package com.antiscam.ticketing.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Fire-and-forget nudges to the Python scheduler service (e.g. "deliver the email outbox now"),
 * so confirmations go out immediately instead of waiting for the next APScheduler tick.
 * Failures are harmless: the periodic outbox job delivers anything left behind.
 */
@Component
public class InternalServiceClient {

    private static final Logger log = LoggerFactory.getLogger(InternalServiceClient.class);

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

    @Value("${app.python-service.url:http://localhost:8000}")
    private String pythonUrl;

    @Value("${app.internal-token:veritix-internal-dev-token}")
    private String internalToken;

    public void flushEmailOutboxAsync() {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(pythonUrl + "/api/notify/flush-outbox"))
                    .timeout(Duration.ofSeconds(10))
                    .header("X-Internal-Token", internalToken)
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build();
            http.sendAsync(req, HttpResponse.BodyHandlers.discarding())
                    .exceptionally(ex -> { log.debug("Outbox flush nudge failed (scheduler will retry): {}", ex.getMessage()); return null; });
        } catch (Exception e) {
            log.debug("Outbox flush nudge not sent: {}", e.getMessage());
        }
    }
}
