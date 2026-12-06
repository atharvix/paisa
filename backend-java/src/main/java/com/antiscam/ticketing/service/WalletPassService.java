package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.Event;
import com.antiscam.ticketing.entity.Ticket;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import org.bouncycastle.cert.jcajce.JcaCertStore;
import org.bouncycastle.cms.CMSProcessableByteArray;
import org.bouncycastle.cms.CMSSignedData;
import org.bouncycastle.cms.CMSSignedDataGenerator;
import org.bouncycastle.cms.jcajce.JcaSignerInfoGeneratorBuilder;
import org.bouncycastle.operator.ContentSigner;
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder;
import org.bouncycastle.operator.jcajce.JcaDigestCalculatorProviderBuilder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.*;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Apple Wallet (.pkpass) and Google Wallet pass export for tickets.
 *
 * <p>Apple: builds pass.json + icons + manifest.json and a detached PKCS#7 (CMS) signature over the
 * manifest using the Pass Type ID certificate (APPLE_CERT_PATH .p12) and Apple's WWDR intermediate.
 * When certificates are not configured, callers fall back to JSON / ICS.</p>
 *
 * <p>Google: signs a "savetowallet" JWT (RS256) with a service-account key and returns the
 * {@code https://pay.google.com/gp/v/save/...} link. Unconfigured servers return the unsigned object.</p>
 */
@Service
public class WalletPassService {

    private static final Logger log = LoggerFactory.getLogger(WalletPassService.class);
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final ObjectMapper JSON = new ObjectMapper();

    @Value("${app.wallet.apple.pass-type-id:}") private String passTypeId;
    @Value("${app.wallet.apple.team-id:}") private String teamId;
    @Value("${app.wallet.apple.cert-path:}") private String certPath;
    @Value("${app.wallet.apple.cert-password:}") private String certPassword;
    @Value("${app.wallet.apple.wwdr-cert-path:}") private String wwdrCertPath;
    @Value("${app.wallet.organization-name:Veritix}") private String organizationName;

    @Value("${app.wallet.google.issuer-id:}") private String googleIssuerId;
    @Value("${app.wallet.google.service-account-key-path:}") private String googleKeyPath;
    @Value("${app.frontend-url:http://localhost:5173}") private String frontendUrl;

    // ================================================================== Apple

    public boolean isAppleConfigured() {
        return notBlank(passTypeId) && notBlank(teamId) && notBlank(certPath) && notBlank(wwdrCertPath)
                && Files.isRegularFile(Path.of(certPath)) && Files.isRegularFile(Path.of(wwdrCertPath));
    }

    /** Human-readable reason the server cannot sign passes (for the fallback response). */
    public String appleConfigurationHint() {
        List<String> missing = new ArrayList<>();
        if (!notBlank(passTypeId)) missing.add("APPLE_PASS_TYPE_ID");
        if (!notBlank(teamId)) missing.add("APPLE_TEAM_ID");
        if (!notBlank(certPath) || !Files.isRegularFile(Path.of(certPath))) missing.add("APPLE_CERT_PATH");
        if (!notBlank(wwdrCertPath) || !Files.isRegularFile(Path.of(wwdrCertPath))) missing.add("APPLE_WWDR_CERT_PATH");
        return missing.isEmpty() ? "configured" : "Missing or unreadable: " + String.join(", ", missing);
    }

    /** pass.json content (eventTicket style) shared by the signed bundle and the JSON fallback. */
    public Map<String, Object> buildPassJson(Ticket t, String passType, String team) {
        Event e = t.getEvent();
        String start = DateTimeFormatter.ofPattern("EEE, d MMM · h:mm a").withLocale(Locale.ENGLISH)
                .format(e.getStartTime().atZoneSameInstant(IST));

        Map<String, Object> pass = new LinkedHashMap<>();
        pass.put("formatVersion", 1);
        pass.put("passTypeIdentifier", notBlank(passType) ? passType : "pass.app.veritix.ticket");
        pass.put("teamIdentifier", notBlank(team) ? team : "UNCONFIGURED");
        pass.put("serialNumber", t.getTicketNumber());
        pass.put("organizationName", organizationName);
        pass.put("description", "Ticket for " + e.getTitle());
        pass.put("logoText", "veritix");
        pass.put("foregroundColor", "rgb(19,21,23)");
        pass.put("labelColor", "rgb(115,117,119)");
        pass.put("backgroundColor", coverRgb(e));
        pass.put("relevantDate", e.getStartTime().toString());
        pass.put("expirationDate", e.getEndTime().plusHours(12).toString());
        pass.put("sharingProhibited", true);
        if (e.getVenueLatitude() != null && e.getVenueLongitude() != null) {
            pass.put("locations", List.of(Map.of(
                    "latitude", e.getVenueLatitude().doubleValue(),
                    "longitude", e.getVenueLongitude().doubleValue(),
                    "relevantText", e.getTitle() + " is nearby. Open your ticket.")));
        }
        Map<String, Object> barcode = Map.of(
                "format", "PKBarcodeFormatQR",
                "message", TicketSigningService.qrPayload(t),
                "messageEncoding", "iso-8859-1",
                "altText", t.getTicketNumber());
        pass.put("barcodes", List.of(barcode));
        pass.put("barcode", barcode); // iOS < 9 compatibility

        Map<String, Object> structure = new LinkedHashMap<>();
        structure.put("primaryFields", List.of(field("event", "EVENT", e.getTitle())));
        structure.put("secondaryFields", List.of(
                field("date", "DATE", start + " IST"),
                field("venue", "VENUE", e.getVenueName())));
        structure.put("auxiliaryFields", List.of(
                field("tier", "SEAT TIER", t.getTicketTier().getName()),
                field("holder", "GUEST", t.getAttendeeName() != null ? t.getAttendeeName() : t.getUser().getFullName()),
                field("status", "STATUS", humanStatus(t))));
        structure.put("backFields", List.of(
                field("address", "Address", e.getVenueAddress()),
                field("ticket", "Ticket number", t.getTicketNumber()),
                field("escrow", "Escrow protection", "Paid ticket money stays locked in escrow until 12 hours after the event ends. Report a fake or empty venue from your ticket in the Veritix app."),
                field("link", "Open in Veritix", trimSlash(frontendUrl) + "/tickets/" + t.getId())));
        pass.put("eventTicket", structure);
        return pass;
    }

    /** Builds and signs a .pkpass zip. Requires {@link #isAppleConfigured()}. */
    public byte[] buildSignedPkpass(Ticket t) throws Exception {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream in = new FileInputStream(certPath)) {
            ks.load(in, certPassword == null ? new char[0] : certPassword.toCharArray());
        }
        String alias = null;
        for (Enumeration<String> en = ks.aliases(); en.hasMoreElements(); ) {
            String a = en.nextElement();
            if (ks.isKeyEntry(a)) { alias = a; break; }
        }
        if (alias == null) throw new IllegalStateException("No private key found in APPLE_CERT_PATH keystore");
        PrivateKey key = (PrivateKey) ks.getKey(alias, certPassword == null ? new char[0] : certPassword.toCharArray());
        X509Certificate signer = (X509Certificate) ks.getCertificate(alias);
        X509Certificate wwdr;
        try (InputStream in = new FileInputStream(wwdrCertPath)) {
            wwdr = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(in);
        }
        return buildPkpass(buildPassJson(t, passTypeId, teamId), key, signer, wwdr);
    }

    /** Assembles pass.json, icons, manifest.json and signature into a .pkpass zip. Public for tests. */
    public static byte[] buildPkpass(Map<String, Object> passJson, PrivateKey key, X509Certificate signer,
                                     X509Certificate wwdr) throws Exception {
        Map<String, byte[]> files = new LinkedHashMap<>();
        files.put("pass.json", JSON.writerWithDefaultPrettyPrinter().writeValueAsBytes(passJson));
        files.put("icon.png", renderMark(29));
        files.put("icon@2x.png", renderMark(58));
        files.put("icon@3x.png", renderMark(87));
        files.put("logo.png", renderMark(50));
        files.put("logo@2x.png", renderMark(100));

        Map<String, String> manifest = new TreeMap<>();
        for (Map.Entry<String, byte[]> f : files.entrySet()) {
            manifest.put(f.getKey(), sha1Hex(f.getValue()));
        }
        byte[] manifestBytes = JSON.writeValueAsBytes(manifest);
        byte[] signature = signManifest(manifestBytes, key, signer, wwdr);

        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bos)) {
            for (Map.Entry<String, byte[]> f : files.entrySet()) putEntry(zip, f.getKey(), f.getValue());
            putEntry(zip, "manifest.json", manifestBytes);
            putEntry(zip, "signature", signature);
        }
        return bos.toByteArray();
    }

    /** Detached CMS SignedData (DER) over manifest.json, including signer + WWDR certificates. */
    public static byte[] signManifest(byte[] manifest, PrivateKey key, X509Certificate signer, X509Certificate wwdr) throws Exception {
        ContentSigner contentSigner = new JcaContentSignerBuilder("SHA256withRSA").build(key);
        CMSSignedDataGenerator gen = new CMSSignedDataGenerator();
        gen.addSignerInfoGenerator(new JcaSignerInfoGeneratorBuilder(new JcaDigestCalculatorProviderBuilder().build())
                .build(contentSigner, signer));
        List<X509Certificate> chain = new ArrayList<>();
        chain.add(signer);
        if (wwdr != null) chain.add(wwdr);
        gen.addCertificates(new JcaCertStore(chain));
        CMSSignedData signed = gen.generate(new CMSProcessableByteArray(manifest), false);
        return signed.getEncoded();
    }

    // ================================================================== Google

    public boolean isGoogleConfigured() {
        return notBlank(googleIssuerId) && notBlank(googleKeyPath) && Files.isRegularFile(Path.of(googleKeyPath));
    }

    /** Google Wallet eventTicketClass + eventTicketObject (works signed or as an unsigned preview). */
    public Map<String, Object> buildGooglePayload(Ticket t) {
        Event e = t.getEvent();
        String issuer = notBlank(googleIssuerId) ? googleIssuerId : "UNCONFIGURED_ISSUER";
        String classId = issuer + ".veritix_event_" + e.getId();
        String objectId = issuer + "." + t.getTicketNumber().replaceAll("[^A-Za-z0-9._-]", "_");

        Map<String, Object> eventClass = new LinkedHashMap<>();
        eventClass.put("id", classId);
        eventClass.put("issuerName", organizationName);
        eventClass.put("reviewStatus", "UNDER_REVIEW");
        eventClass.put("eventName", localized(e.getTitle()));
        eventClass.put("venue", Map.of("name", localized(e.getVenueName()), "address", localized(e.getVenueAddress())));
        eventClass.put("dateTime", Map.of("start", e.getStartTime().toString(), "end", e.getEndTime().toString()));
        eventClass.put("hexBackgroundColor", coverHex(e));

        Map<String, Object> obj = new LinkedHashMap<>();
        obj.put("id", objectId);
        obj.put("classId", classId);
        obj.put("state", "ACTIVE");
        obj.put("ticketHolderName", t.getAttendeeName() != null ? t.getAttendeeName() : t.getUser().getFullName());
        obj.put("ticketNumber", t.getTicketNumber());
        obj.put("ticketType", localized(t.getTicketTier().getName()));
        obj.put("barcode", Map.of("type", "QR_CODE", "value", TicketSigningService.qrPayload(t), "alternateText", t.getTicketNumber()));
        if (e.getVenueLatitude() != null && e.getVenueLongitude() != null) {
            obj.put("locations", List.of(Map.of("latitude", e.getVenueLatitude().doubleValue(), "longitude", e.getVenueLongitude().doubleValue())));
        }
        return Map.of("eventTicketClasses", List.of(eventClass), "eventTicketObjects", List.of(obj));
    }

    /** Signed "Save to Google Wallet" link. Requires {@link #isGoogleConfigured()}. */
    public String googleSaveUrl(Ticket t) throws Exception {
        JsonNode sa = JSON.readTree(Files.readAllBytes(Path.of(googleKeyPath)));
        String clientEmail = sa.path("client_email").asText();
        String pem = sa.path("private_key").asText();
        if (clientEmail.isBlank() || pem.isBlank()) throw new IllegalStateException("Service account JSON missing client_email / private_key");
        PrivateKey key = readPkcs8Pem(pem);
        String jwt = Jwts.builder()
                .issuer(clientEmail)
                .audience().add("google").and()
                .claim("typ", "savetowallet")
                .claim("origins", List.of(frontendUrl))
                .claim("payload", buildGooglePayload(t))
                .issuedAt(new Date())
                .signWith(key, Jwts.SIG.RS256)
                .compact();
        return "https://pay.google.com/gp/v/save/" + jwt;
    }

    // ================================================================== helpers

    private static Map<String, Object> field(String key, String label, String value) {
        return Map.of("key", key, "label", label, "value", value == null ? "" : value);
    }

    private static Map<String, Object> localized(String value) {
        return Map.of("defaultValue", Map.of("language", "en-IN", "value", value == null ? "" : value));
    }

    private static String humanStatus(Ticket t) {
        return switch (t.getStatus()) {
            case PAID_HELD_IN_ESCROW -> "Paid · held in escrow";
            case GOING -> "Going";
            case CHECKED_IN -> "Checked in";
            case DISPUTE_FROZEN -> "Escrow frozen";
            case AUTO_REFUNDED -> "Refunded";
            case SETTLED_RELEASED -> "Settled";
            case PENDING_APPROVAL -> "Pending approval";
            case DECLINED -> "Declined";
        };
    }

    private static String coverHex(Event e) {
        int idx = e.getCoverIndex() == null ? 0 : Math.floorMod(e.getCoverIndex(), EmailTemplates.COVERS.length);
        return EmailTemplates.COVERS[idx][0];
    }

    private static String coverRgb(Event e) {
        Color c = Color.decode(coverHex(e));
        return "rgb(" + c.getRed() + "," + c.getGreen() + "," + c.getBlue() + ")";
    }

    /** Ink rounded-square "v" mark used as pass icon / logo. */
    static byte[] renderMark(int size) throws Exception {
        BufferedImage img = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setColor(new Color(19, 21, 23));
            int r = Math.max(4, size / 4);
            g.fillRoundRect(0, 0, size, size, r, r);
            g.setColor(Color.WHITE);
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, (int) (size * 0.62)));
            FontMetrics fm = g.getFontMetrics();
            String s = "v";
            g.drawString(s, (size - fm.stringWidth(s)) / 2, (size - fm.getHeight()) / 2 + fm.getAscent());
        } finally {
            g.dispose();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    private static void putEntry(ZipOutputStream zip, String name, byte[] data) throws Exception {
        zip.putNextEntry(new ZipEntry(name));
        zip.write(data);
        zip.closeEntry();
    }

    static String sha1Hex(byte[] data) throws NoSuchAlgorithmException {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-1").digest(data));
    }

    static PrivateKey readPkcs8Pem(String pem) throws Exception {
        String b64 = pem.replace("-----BEGIN PRIVATE KEY-----", "").replace("-----END PRIVATE KEY-----", "").replaceAll("\\s", "");
        return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(b64.getBytes(StandardCharsets.US_ASCII))));
    }

    private static boolean notBlank(String s) { return s != null && !s.isBlank(); }

    private static String trimSlash(String u) { return u.endsWith("/") ? u.substring(0, u.length() - 1) : u; }
}
