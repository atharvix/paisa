package com.antiscam.ticketing.service;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class RegistrationQuestionsTest {

    private final RegistrationQuestions rq = new RegistrationQuestions();

    private String questions() {
        return rq.normalizeQuestions(List.of(
                Map.of("type", "short", "label", "What do you build?", "required", true),
                Map.of("type", "one", "label", "Role", "options", List.of("Founder", "Engineer")),
                Map.of("type", "linkedin"),
                Map.of("type", "terms", "required", true)));
    }

    @Test
    void normalizesIdsAndDefaultLabels() {
        String q = questions();
        assertTrue(q.contains("\"id\":\"q1\""));
        assertTrue(q.contains("LinkedIn profile"));
        assertTrue(q.contains("code of conduct"));
    }

    @Test
    void rejectsChoiceWithoutOptions() {
        assertThrows(IllegalArgumentException.class, () -> rq.normalizeQuestions(List.of(Map.of("type", "one", "label", "Pick"))));
    }

    @Test
    void validatesRequiredAndChoices() {
        String q = questions();
        assertThrows(IllegalArgumentException.class, () -> rq.validateAnswers(q, Map.of("q4", true)));
        assertThrows(IllegalArgumentException.class, () -> rq.validateAnswers(q, Map.of("q1", "Apps", "q2", "Wizard", "q4", true)));
        String ok = rq.validateAnswers(q, Map.of("q1", "Apps", "q2", "Founder", "q4", true));
        assertTrue(ok.contains("\"value\":\"Founder\""));
        assertNull(rq.validateAnswers("[]", Map.of()));
    }
}
