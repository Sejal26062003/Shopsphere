package com.sejal.e_commerce.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final String DEV_FROM = "sejalbhaiswar2603@gmail.com";

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendEmail(
            String to,
            String subject,
            String text) {

        System.out.println("=================================");
        System.out.println("STARTING EMAIL SEND");
        System.out.println("TO: " + to);
        System.out.println("SUBJECT: " + subject);
        System.out.println("TEXT:");
        System.out.println(text);
        System.out.println("=================================");

        if (mailUsername == null || mailUsername.isBlank()
                || mailPassword == null || mailPassword.isBlank()) {

            throw new IllegalStateException(
                    "Gmail SMTP is not configured. Set the "
                            + "MAIL_USERNAME and MAIL_PASSWORD "
                            + "environment variables (Gmail App "
                            + "Password) and restart the server."
            );
        }

        SimpleMailMessage message =
                new SimpleMailMessage();

        message.setFrom(
                mailUsername == null || mailUsername.isBlank()
                        ? DEV_FROM
                        : mailUsername
        );
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        mailSender.send(message);

        System.out.println("=================================");
        System.out.println("EMAIL SENT SUCCESSFULLY");
        System.out.println("=================================");
    }
}