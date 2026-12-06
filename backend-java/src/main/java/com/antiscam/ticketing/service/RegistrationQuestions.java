package com.antiscam.ticketing.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Host-defined registration questions (mirrors the Kaigi prototype's QTYPES) and answer validation.
 *
 * <p>Stored on events as a JSON array: {@code [{id, type, label, required, options[]}]}.
 * Answers are stored on tickets as {@code [{id, label, type, value}]} so hosts see a stable snapshot
 * even if they later edit the questions.</p>
 */
@Component
public class RegistrationQuestions {

    public static final Set<String> TYPES = Set.of(
            "short", "long", "one", "multi", "checkbox", "terms",
            "linkedin", "github", "x", "instagram", "website", "phone", "company", "title");

    private static final Map<String, String> DEFAULT_LABELS = Map.ofEntries(
            Map.entry("linkedin", "LinkedIn profile"), Map.entry("github", "GitHub profile"),
            Map.entry("x", "X profile"), Map.entry("instagram", "Instagram"),
            Map.entry("website", "Website"), Map.entry("phone", "Phone number"),
            Map.entry("company", "Company"), Map.entry("title", "Job title"),
            Map.entry("terms", "I agree to the code of conduct"));

    private static final int MAX_QUESTIONS = 12;
    private static final int MAX_ANSWER = 1000;

    private final ObjectMapper mapper = new ObjectMapper();

    /** Validates and normalises host questions into the stored JSON array string. */
    public String normalizeQuestions(List<Map<String, Object>> raw) {
        ArrayNode out = mapper.createArrayNode();
        if (raw == null) return "[]";
        if (raw.size() > MAX_QUESTIONS) throw new IllegalArgumentException("At most " + MAX_QUESTIONS + " registration questions");
        Set<String> ids = new HashSet<>();
        int n = 0;
        for (Map<String, Object> q : raw) {
            n++;
            String type = String.valueOf(q.getOrDefault("type", "short")).trim().toLowerCase(Locale.ROOT);
            if (!TYPES.contains(type)) throw new IllegalArgumentException("Unknown question type: " + type);
            String label = Objects.toString(q.get("label"), "").trim();
            if (label.isEmpty()) label = DEFAULT_LABELS.getOrDefault(type, "");
            if (label.isEmpty()) throw new IllegalArgumentException("Question " + n + " needs a label");
            if (label.length() > 200) throw new IllegalArgumentException("Question " + n + " label is too long");
            String id = Objects.toString(q.get("id"), "").trim();
            if (id.isEmpty() || !id.matches("[A-Za-z0-9_-]{1,40}") || ids.contains(id)) id = "q" + n;
            while (ids.contains(id)) id = id + "_";
            ids.add(id);

            ObjectNode node = out.addObject();
            node.put("id", id);
            node.put("type", type);
            node.put("label", label);
            node.put("required", Boolean.TRUE.equals(q.get("required")) || "true".equals(String.valueOf(q.get("required"))));
            if (type.equals("one") || type.equals("multi")) {
                List<String> opts = new ArrayList<>();
                Object rawOpts = q.get("options");
                if (rawOpts instanceof Collection<?> c) {
                    for (Object o : c) {
                        String s = Objects.toString(o, "").trim();
                        if (!s.isEmpty() && !opts.contains(s)) opts.add(s);
                    }
                }
                if (opts.size() < 2) throw new IllegalArgumentException("\"" + label + "\" needs at least two options");
                ArrayNode arr = node.putArray("options");
                opts.forEach(arr::add);
            }
        }
        return out.toString();
    }

    public JsonNode parse(String json) {
        try {
            return mapper.readTree(json == null || json.isBlank() ? "[]" : json);
        } catch (JsonProcessingException e) {
            return mapper.createArrayNode();
        }
    }

    /**
     * Checks answers against the event's questions (required, option membership, length) and returns the
     * normalised answers JSON, or {@code null} when the event has no questions.
     */
    public String validateAnswers(String questionsJson, Map<String, Object> answers) {
        JsonNode questions = parse(questionsJson);
        if (!questions.isArray() || questions.isEmpty()) return null;
        Map<String, Object> a = answers == null ? Map.of() : answers;
        ArrayNode out = mapper.createArrayNode();
        for (JsonNode q : questions) {
            String id = q.path("id").asText();
            String type = q.path("type").asText("short");
            String label = q.path("label").asText(id);
            boolean required = q.path("required").asBoolean(false);
            Object v = a.get(id);

            ObjectNode node = mapper.createObjectNode();
            node.put("id", id);
            node.put("label", label);
            node.put("type", type);

            switch (type) {
                case "checkbox", "terms" -> {
                    boolean checked = Boolean.TRUE.equals(v) || "true".equalsIgnoreCase(String.valueOf(v));
                    if (required && !checked) throw new IllegalArgumentException("Please confirm: " + label);
                    node.put("value", checked);
                }
                case "multi" -> {
                    List<String> picked = new ArrayList<>();
                    if (v instanceof Collection<?> c) for (Object o : c) picked.add(Objects.toString(o, "").trim());
                    else if (v != null && !String.valueOf(v).isBlank()) picked.add(String.valueOf(v).trim());
                    picked.removeIf(String::isEmpty);
                    Set<String> allowed = options(q);
                    for (String p : picked) if (!allowed.contains(p)) throw new IllegalArgumentException("Invalid choice for " + label);
                    if (required && picked.isEmpty()) throw new IllegalArgumentException("Please answer: " + label);
                    ArrayNode arr = node.putArray("value");
                    picked.forEach(arr::add);
                }
                default -> {
                    String s = v == null ? "" : String.valueOf(v).trim();
                    if (s.length() > MAX_ANSWER) throw new IllegalArgumentException("Answer too long: " + label);
                    if (required && s.isEmpty()) throw new IllegalArgumentException("Please answer: " + label);
                    if (type.equals("one") && !s.isEmpty() && !options(q).contains(s)) {
                        throw new IllegalArgumentException("Invalid choice for " + label);
                    }
                    node.put("value", s);
                }
            }
            out.add(node);
        }
        return out.toString();
    }

    private static Set<String> options(JsonNode q) {
        Set<String> s = new HashSet<>();
        q.path("options").forEach(o -> s.add(o.asText()));
        return s;
    }
}
