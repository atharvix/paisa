package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.Ticket;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.UUID;

/**
 * HMAC-SHA256 signing for ticket QR codes. Shared by paid escrow tickets, free RSVPs,
 * the in-app QR, and Apple / Google Wallet passes so every surface encodes the same payload.
 */
@Service
public class TicketSigningService {

    @Value("${app.jwt.secret}")
    private String qrSigningSecret;

    public String signQrPayload(String ticketNumber, Long userId, Long eventId) {
        try {
            String data = ticketNumber + "|" + userId + "|" + eventId + "|ESCROW_VERIFIED";
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(qrSigningSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return "SIG_" + UUID.randomUUID().toString().replace("-", "");
        }
    }

    /** The exact string rendered into QR codes (app, Apple Wallet, Google Wallet). */
    public static String qrPayload(Ticket ticket) {
        return "VTX1|" + ticket.getTicketNumber() + "|" + ticket.getQrCodeSignature();
    }
}
