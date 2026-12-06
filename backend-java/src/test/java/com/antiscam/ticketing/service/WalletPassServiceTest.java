package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.Event;
import com.antiscam.ticketing.entity.Ticket;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.cert.X509CertificateHolder;
import org.bouncycastle.cert.jcajce.JcaX509CertificateConverter;
import org.bouncycastle.cert.jcajce.JcaX509v3CertificateBuilder;
import org.bouncycastle.cms.CMSProcessableByteArray;
import org.bouncycastle.cms.CMSSignedData;
import org.bouncycastle.cms.SignerInformation;
import org.bouncycastle.cms.jcajce.JcaSimpleSignerInfoVerifierBuilder;
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.math.BigInteger;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.*;

class WalletPassServiceTest {

    private final ObjectMapper json = new ObjectMapper();

    private WalletPassService service() {
        WalletPassService s = new WalletPassService();
        ReflectionTestUtils.setField(s, "organizationName", "Veritix");
        ReflectionTestUtils.setField(s, "frontendUrl", "https://app.veritix.test");
        ReflectionTestUtils.setField(s, "passTypeId", "");
        ReflectionTestUtils.setField(s, "teamId", "");
        ReflectionTestUtils.setField(s, "certPath", "");
        ReflectionTestUtils.setField(s, "wwdrCertPath", "");
        ReflectionTestUtils.setField(s, "googleIssuerId", "");
        ReflectionTestUtils.setField(s, "googleKeyPath", "");
        return s;
    }

    @Test
    void unconfiguredServerReportsMissingKeys() {
        WalletPassService s = service();
        assertFalse(s.isAppleConfigured());
        assertFalse(s.isGoogleConfigured());
        String hint = s.appleConfigurationHint();
        assertTrue(hint.contains("APPLE_PASS_TYPE_ID") && hint.contains("APPLE_CERT_PATH"), hint);
    }

    @Test
    void passJsonCarriesQrDateVenueAndTier() {
        Event e = Fixtures.event();
        Ticket t = Fixtures.ticket(e);
        Map<String, Object> pass = service().buildPassJson(t, "pass.test.id", "TEAM123");
        JsonNode n = json.valueToTree(pass);
        assertEquals("pass.test.id", n.path("passTypeIdentifier").asText());
        assertEquals("TKT-EVT42-ABCD1234", n.path("serialNumber").asText());
        assertEquals("VTX1|TKT-EVT42-ABCD1234|deadbeef", n.path("barcodes").get(0).path("message").asText());
        assertEquals("PKBarcodeFormatQR", n.path("barcodes").get(0).path("format").asText());
        String struct = n.path("eventTicket").toString();
        assertTrue(struct.contains("Social, Indiranagar"));
        assertTrue(struct.contains("General"));
        assertTrue(struct.contains("6:30 PM"), struct);
    }

    @Test
    void signedPkpassHasValidManifestAndDetachedSignature() throws Exception {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048);
        KeyPair kp = kpg.generateKeyPair();
        X509Certificate cert = selfSigned(kp, "CN=Pass Type ID: pass.test.id");

        Ticket t = Fixtures.ticket(Fixtures.event());
        byte[] pkpass = WalletPassService.buildPkpass(service().buildPassJson(t, "pass.test.id", "TEAM123"),
                kp.getPrivate(), cert, cert);

        Map<String, byte[]> files = new HashMap<>();
        try (ZipInputStream zin = new ZipInputStream(new ByteArrayInputStream(pkpass))) {
            for (ZipEntry en; (en = zin.getNextEntry()) != null; ) files.put(en.getName(), zin.readAllBytes());
        }
        assertTrue(files.keySet().containsAll(List.of("pass.json", "manifest.json", "signature", "icon.png", "logo.png")));

        JsonNode manifest = json.readTree(files.get("manifest.json"));
        for (Map.Entry<String, byte[]> f : files.entrySet()) {
            if (f.getKey().equals("manifest.json") || f.getKey().equals("signature")) continue;
            assertEquals(WalletPassService.sha1Hex(f.getValue()), manifest.path(f.getKey()).asText(), f.getKey());
        }

        CMSSignedData signed = new CMSSignedData(new CMSProcessableByteArray(files.get("manifest.json")), files.get("signature"));
        SignerInformation signer = signed.getSignerInfos().getSigners().iterator().next();
        assertTrue(signer.verify(new JcaSimpleSignerInfoVerifierBuilder().build(cert)));
    }

    @Test
    void googlePayloadHasClassAndObject() {
        Map<String, Object> p = service().buildGooglePayload(Fixtures.ticket(Fixtures.event()));
        JsonNode n = json.valueToTree(p);
        assertEquals("QR_CODE", n.path("eventTicketObjects").get(0).path("barcode").path("type").asText());
        assertEquals(n.path("eventTicketClasses").get(0).path("id").asText(),
                n.path("eventTicketObjects").get(0).path("classId").asText());
    }

    private static X509Certificate selfSigned(KeyPair kp, String dn) throws Exception {
        X500Name name = new X500Name(dn);
        Date from = new Date(System.currentTimeMillis() - 60_000);
        Date to = new Date(System.currentTimeMillis() + 86_400_000L);
        X509CertificateHolder holder = new JcaX509v3CertificateBuilder(name, BigInteger.valueOf(System.nanoTime()), from, to, name, kp.getPublic())
                .build(new JcaContentSignerBuilder("SHA256withRSA").build(kp.getPrivate()));
        return new JcaX509CertificateConverter().getCertificate(holder);
    }
}
