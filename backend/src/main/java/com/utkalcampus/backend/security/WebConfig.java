package com.utkalcampus.backend.security;

import jakarta.servlet.Filter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Paths;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String uploadPath = Paths.get("uploads").toAbsolutePath().toUri().toString();
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(uploadPath);
    }

    @Bean
    public FilterRegistrationBean<Filter> pdfInlineHeaderFilter() {
        FilterRegistrationBean<Filter> registration = new FilterRegistrationBean<>();
        registration.setFilter((request, response, chain) -> {
            if (request instanceof HttpServletRequest req && response instanceof HttpServletResponse res) {
                String uri = req.getRequestURI();
                if (uri != null && uri.startsWith("/uploads/") && uri.toLowerCase().endsWith(".pdf")) {
                    String rawName = Paths.get(uri).getFileName().toString().replaceAll("[^a-zA-Z0-9._-]", "_");
                    res.setContentType("application/pdf");
                    res.setHeader("Content-Disposition", "inline; filename=\"" + rawName + "\"");
                    res.setHeader("X-Content-Type-Options", "nosniff");
                }
            }
            chain.doFilter(request, response);
        });
        registration.addUrlPatterns("/uploads/*");
        return registration;
    }
}
