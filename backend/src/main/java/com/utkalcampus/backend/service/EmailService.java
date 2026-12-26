package com.utkalcampus.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    @Value("${app.mail.smtp-host:localhost}")
    private String smtpHost;

    @Value("${app.mail.smtp-port:54325}")
    private int smtpPort;

    @Value("${app.mail.from:no-reply@utkalcampus.local}")
    private String fromAddress;

    public void sendConfirmationEmail(String toEmail, String fullName, String confirmUrl) {
        String subject = "Confirm your Utkal Campus account";
        String body = "Hi " + (fullName != null && !fullName.isBlank() ? fullName : "Student") + ",\r\n\r\n"
                + "Please confirm your Utkal Campus account by opening the link below:\r\n"
                + confirmUrl + "\r\n\r\n"
                + "This link expires in 24 hours and can only be used once.\r\n";
        sendPlainText(toEmail, subject, body);
    }

    public void sendPasswordOtpEmail(String toEmail, String fullName, String otpCode) {
        String subject = "Your Utkal Campus verification code";
        String body = "Hi " + (fullName != null && !fullName.isBlank() ? fullName : "Student") + ",\r\n\r\n"
                + "Use this one-time verification code to change or set your password:\r\n\r\n"
                + otpCode + "\r\n\r\n"
                + "This code expires in 10 minutes and can only be used once.\r\n";
        sendPlainText(toEmail, subject, body);
    }

    private void sendPlainText(String toEmail, String subject, String body) {

        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(smtpHost, smtpPort), 3000);
            socket.setSoTimeout(3000);
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            BufferedWriter writer = new BufferedWriter(
                    new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));

            expectPrefix(reader, "220");
            sendCmd(writer, reader, "HELO localhost", "250");
            sendCmd(writer, reader, "MAIL FROM:<" + sanitizeHeader(fromAddress) + ">", "250");
            sendCmd(writer, reader, "RCPT TO:<" + sanitizeHeader(toEmail) + ">", "250");
            sendCmd(writer, reader, "DATA", "354");

            writer.write("From: Utkal Campus <" + sanitizeHeader(fromAddress) + ">\r\n");
            writer.write("To: <" + sanitizeHeader(toEmail) + ">\r\n");
            writer.write("Subject: " + sanitizeHeader(subject) + "\r\n");
            writer.write("Content-Type: text/plain; charset=UTF-8\r\n");
            writer.write("\r\n");
            writer.write(body);
            writer.write("\r\n.\r\n");
            writer.flush();
            expectPrefix(reader, "250");
            sendCmd(writer, reader, "QUIT", "221");
            log.info("Sent confirmation email to {} via {}:{}", toEmail, smtpHost, smtpPort);
        } catch (Exception e) {
            log.warn("SMTP delivery to {}:{} failed ({}) for {} ({})",
                    smtpHost, smtpPort, e.getMessage(), toEmail, subject);
        }
    }

    private void sendCmd(BufferedWriter writer, BufferedReader reader, String cmd, String expectedCode) throws Exception {
        writer.write(cmd + "\r\n");
        writer.flush();
        expectPrefix(reader, expectedCode);
    }

    private void expectPrefix(BufferedReader reader, String expectedCode) throws Exception {
        String line = reader.readLine();
        if (line == null || !line.startsWith(expectedCode)) {
            throw new IllegalStateException("Unexpected SMTP response: " + line);
        }
        while (line.length() >= 4 && line.charAt(3) == '-') {
            line = reader.readLine();
        }
    }

    private String sanitizeHeader(String val) {
        return val == null ? "" : val.replaceAll("[\\r\\n]", "");
    }
}
