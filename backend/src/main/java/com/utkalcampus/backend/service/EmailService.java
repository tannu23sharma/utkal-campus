package com.utkalcampus.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final String from;

    public EmailService(JavaMailSender mailSender, @Value("${spring.mail.username}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    public void sendConfirmationEmail(String to, String fullName, String confirmUrl) {
        send(to, "Confirm your Utkal Campus account",
                "Hi " + fullName + ",\n\nConfirm your account:\n" + confirmUrl
                        + "\n\nThis link expires in 24 hours.");
    }

    public void sendPasswordOtpEmail(String to, String fullName, String code) {
        send(to, "Your Utkal Campus verification code",
                "Hi " + fullName + ",\n\nYour code is " + code + ". It expires in 10 minutes.");
    }

    private void send(String to, String subject, String body) {
        try {
            var message = new SimpleMailMessage();
            message.setFrom("Utkal Campus <" + from + ">");
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            log.info("Email accepted by mail server");
        } catch (Exception e) {
            log.warn("Could not send email", e);
        }
    }
}