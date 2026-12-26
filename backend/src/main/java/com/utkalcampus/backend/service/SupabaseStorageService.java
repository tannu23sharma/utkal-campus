package com.utkalcampus.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

@Service
public class SupabaseStorageService {

    public static final String RESOURCES_BUCKET = "utkal-resources";
    public static final String RESOURCE_PREVIEWS_BUCKET = "utkal-resource-previews";
    public static final String MEDIA_BUCKET = "utkal-media";
    public static final String AVATARS_BUCKET = "utkal-avatars";
    public static final String STORAGE_PREFIX = "storage://";

    private final String supabaseBaseUrl;
    private final String serviceRoleKey;
    private final int defaultTtlSeconds;
    private final HttpClient httpClient;
    private final RestTemplate restTemplate = new RestTemplate();

    public SupabaseStorageService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.service-role-key}") String serviceRoleKey,
            @Value("${supabase.storage.signed-url-ttl-seconds:900}") int defaultTtlSeconds
    ) {
        this.supabaseBaseUrl = supabaseUrl.endsWith("/")
                ? supabaseUrl.substring(0, supabaseUrl.length() - 1)
                : supabaseUrl;
        this.serviceRoleKey = serviceRoleKey != null ? serviceRoleKey.trim() : "";
        this.defaultTtlSeconds = defaultTtlSeconds;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public String toStorageRef(String bucket, String objectKey) {
        return STORAGE_PREFIX + bucket + "/" + objectKey;
    }

    public String[] parseStorageRef(String ref) {
        if (ref == null || !ref.startsWith(STORAGE_PREFIX)) {
            return null;
        }
        String rest = ref.substring(STORAGE_PREFIX.length());
        int slash = rest.indexOf('/');
        if (slash <= 0 || slash >= rest.length() - 1) {
            return null;
        }
        String bucket = rest.substring(0, slash);
        String key = rest.substring(slash + 1);
        if (key.contains("..") || key.contains("\\")) {
            return null;
        }
        return new String[]{bucket, key};
    }

    public void uploadObject(String bucket, String objectKey, byte[] bytes, String contentType) {
        if (serviceRoleKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Storage unavailable");
        }
        String url = supabaseBaseUrl + "/storage/v1/object/" + bucket + "/" + objectKey;
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + serviceRoleKey)
                .header("apikey", serviceRoleKey)
                .header("Content-Type", contentType != null ? contentType : "application/octet-stream")
                .header("x-upsert", "true")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build();
        try {
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unable to store file.");
            }
        } catch (IOException | InterruptedException ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Storage error");
        }
    }

    public byte[] downloadObject(String bucket, String objectKey) {
        if (serviceRoleKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Storage unavailable");
        }
        String url = supabaseBaseUrl + "/storage/v1/object/authenticated/" + bucket + "/" + objectKey;
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + serviceRoleKey)
                .header("apikey", serviceRoleKey)
                .GET()
                .build();
        try {
            HttpResponse<byte[]> res = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
            }
            return res.body();
        } catch (IOException | InterruptedException ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource file not found");
        }
    }

    public void deleteStorageRef(String ref) {
        String[] parsed = parseStorageRef(ref);
        if (parsed == null || serviceRoleKey.isBlank()) {
            return;
        }
        String url = supabaseBaseUrl + "/storage/v1/object/" + parsed[0] + "/" + parsed[1];
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + serviceRoleKey)
                .header("apikey", serviceRoleKey)
                .DELETE()
                .build();
        try {
            httpClient.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (IOException | InterruptedException ignored) {
            if (ignored instanceof InterruptedException) Thread.currentThread().interrupt();
        }
    }

    public String resolveSignedUrl(String ref) {
        if (ref == null || ref.isBlank()) {
            return ref;
        }
        String[] parsed = parseStorageRef(ref);
        if (parsed == null || serviceRoleKey.isBlank()) {
            return ref;
        }
        return createSignedUrl(parsed[0], parsed[1], defaultTtlSeconds);
    }

    public String createSignedUrl(String bucket, String objectKey, int expiresInSeconds) {
        String url = supabaseBaseUrl + "/storage/v1/object/sign/" + bucket + "/" + objectKey;
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(serviceRoleKey);
            headers.set("apikey", serviceRoleKey);
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(Map.of("expiresIn", expiresInSeconds), headers);
            var resp = restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    entity,
                    new ParameterizedTypeReference<Map<String, Object>>() {}
            );
            Map<String, Object> body = resp.getBody();
            if (body == null) {
                return null;
            }
            Object raw = body.get("signedURL") != null ? body.get("signedURL") : body.get("signedUrl");
            String signedPath = raw != null ? raw.toString() : null;
            if (signedPath == null || signedPath.isBlank()) {
                return null;
            }
            if (signedPath.startsWith("/storage/v1/")) {
                return signedPath;
            }
            if (signedPath.startsWith("/object/")) {
                return "/storage/v1" + signedPath;
            }
            return signedPath;
        } catch (Exception ex) {
            return null;
        }
    }
}
