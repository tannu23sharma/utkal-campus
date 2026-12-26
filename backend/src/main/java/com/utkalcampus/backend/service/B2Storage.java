package com.utkalcampus.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;

@Service
public class B2Storage {
    private final S3Client client;
    private final S3Presigner presigner;
    private final String bucket;

    public B2Storage(@Value("${b2.region}") String region,
                     @Value("${b2.bucket}") String bucket,
                     @Value("${b2.key-id}") String keyId,
                     @Value("${b2.app-key}") String appKey) {
        URI endpoint = URI.create("https://s3." + region + ".backblazeb2.com");
        var credentials = StaticCredentialsProvider.create(AwsBasicCredentials.create(keyId, appKey));
        this.bucket = bucket;
        this.client = S3Client.builder().endpointOverride(endpoint)
                .region(Region.of(region)).credentialsProvider(credentials).build();
        this.presigner = S3Presigner.builder().endpointOverride(endpoint)
                .region(Region.of(region)).credentialsProvider(credentials).build();
    }

    public void upload(String name, MultipartFile file) throws IOException {
        String type = MediaTypeFactory.getMediaType(name)
                .orElse(MediaType.APPLICATION_OCTET_STREAM).toString();
        client.putObject(r -> r.bucket(bucket).key(name).contentType(type),
                RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
    }

    public void delete(String name) {
        client.deleteObject(r -> r.bucket(bucket).key(name));
    }

    public String temporaryUrl(String name) {
        return presigner.presignGetObject(p -> p
                        .signatureDuration(Duration.ofMinutes(15))
                        .getObjectRequest(g -> g.bucket(bucket).key(name)))
                .url().toString();
    }
}