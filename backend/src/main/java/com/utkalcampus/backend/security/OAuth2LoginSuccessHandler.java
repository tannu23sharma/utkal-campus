package com.utkalcampus.backend.security;

import com.utkalcampus.backend.controller.SecuritySettingsController;
import com.utkalcampus.backend.entity.Role;
import com.utkalcampus.backend.entity.User;
import com.utkalcampus.backend.entity.UserIdentity;
import com.utkalcampus.backend.repository.UserIdentityRepository;
import com.utkalcampus.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.RequestEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@Component
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final UserIdentityRepository identityRepository;
    private final JwtService jwtService;
    private final OAuth2AuthorizedClientService authorizedClientService;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${app.frontend-url:http://localhost:6000}")
    private String frontendUrl;

    public OAuth2LoginSuccessHandler(
            UserRepository userRepository,
            UserIdentityRepository identityRepository,
            JwtService jwtService,
            OAuth2AuthorizedClientService authorizedClientService
    ) {
        this.userRepository = userRepository;
        this.identityRepository = identityRepository;
        this.jwtService = jwtService;
        this.authorizedClientService = authorizedClientService;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException {
        if (!(authentication instanceof OAuth2AuthenticationToken oauthToken)) {
            redirectWithError(response, "oauth_failed");
            return;
        }

        String provider = oauthToken.getAuthorizedClientRegistrationId();
        OAuth2User oauthUser = oauthToken.getPrincipal();

        VerifiedEmailResult emailResult = resolveVerifiedEmail(provider, oauthToken, oauthUser);
        if (emailResult == null || !emailResult.verified() || emailResult.email() == null) {
            redirectWithError(response, "email_unverified");
            return;
        }

        String normalizedEmail = emailResult.email().trim().toLowerCase();
        String subject = extractSubject(provider, oauthUser);
        String displayName = extractDisplayName(oauthUser, normalizedEmail);
        String base = trimTrailingSlash(frontendUrl);

        HttpSession session = request.getSession(false);
        Long linkUserId = session != null
                ? (Long) session.getAttribute(SecuritySettingsController.LINK_USER_SESSION_KEY)
                : null;
        if (session != null && linkUserId != null) {
            session.removeAttribute(SecuritySettingsController.LINK_USER_SESSION_KEY);
            User targetUser = userRepository.findById(linkUserId).orElse(null);
            if (targetUser == null) {
                response.sendRedirect(base + "/me/settings?linkError=user_not_found");
                return;
            }
            var existingIdentity = identityRepository.findByProviderAndProviderSubject(provider, subject);
            if (existingIdentity.isPresent() && !existingIdentity.get().getUser().getId().equals(targetUser.getId())) {
                response.sendRedirect(base + "/me/settings?linkError=identity_already_linked");
                return;
            }
            upsertIdentity(targetUser, provider, subject, normalizedEmail);
            response.sendRedirect(base + "/me/settings?linked=" + urlEncode(provider));
            return;
        }

        User user;
        var identityOpt = identityRepository.findByProviderAndProviderSubject(provider, subject);
        if (identityOpt.isPresent()) {
            user = identityOpt.get().getUser();
        } else {
            var existingOpt = userRepository.findByEmail(normalizedEmail);
            if (existingOpt.isPresent()) {
                user = existingOpt.get();
                if (!user.isEmailVerified()) {
                    redirectWithError(response, "unverified_local_account&email=" + urlEncode(normalizedEmail));
                    return;
                }
                if (user.getOauthProvider() == null) {
                    user.setOauthProvider(provider);
                    user.setOauthSubject(subject);
                    userRepository.save(user);
                }
                upsertIdentity(user, provider, subject, normalizedEmail);
            } else {
                user = User.builder()
                        .fullName(displayName)
                        .username(generateUniqueUsername(displayName))
                        .email(normalizedEmail)
                        .department(null)
                        .role(Role.STUDENT)
                        .profileCompleted(false)
                        .emailVerified(true)
                        .oauthProvider(provider)
                        .oauthSubject(subject)
                        .build();
                userRepository.save(user);
                upsertIdentity(user, provider, subject, normalizedEmail);
            }
        }

        String jwt = jwtService.generateToken(user);
        response.sendRedirect(base + "/oauth2/callback#token=" + urlEncode(jwt));
    }

    private void upsertIdentity(User user, String provider, String subject, String email) {
        if (identityRepository.findByUserIdAndProvider(user.getId(), provider).isPresent()) {
            return;
        }
        identityRepository.save(UserIdentity.builder()
                .user(user)
                .provider(provider.toLowerCase())
                .providerSubject(subject)
                .email(email)
                .build());
    }

    private VerifiedEmailResult resolveVerifiedEmail(
            String provider,
            OAuth2AuthenticationToken token,
            OAuth2User oauthUser
    ) {
        if ("github".equalsIgnoreCase(provider)) {
            return resolveGitHubVerifiedEmail(token, oauthUser);
        }

        Object rawEmail = oauthUser.getAttribute("email");
        if ((rawEmail == null || rawEmail.toString().isBlank()) && "microsoft".equalsIgnoreCase(provider)) {
            Object preferred = oauthUser.getAttribute("preferred_username");
            if (preferred != null && preferred.toString().contains("@")) {
                rawEmail = preferred;
            }
        }
        if (rawEmail == null || rawEmail.toString().isBlank()) {
            return null;
        }
        Object verifiedAttr = oauthUser.getAttribute("email_verified");
        boolean verified = verifiedAttr == null
                ? "microsoft".equalsIgnoreCase(provider)
                : Boolean.parseBoolean(verifiedAttr.toString());
        return new VerifiedEmailResult(rawEmail.toString(), verified);
    }

    private VerifiedEmailResult resolveGitHubVerifiedEmail(OAuth2AuthenticationToken token, OAuth2User oauthUser) {
        try {
            OAuth2AuthorizedClient client = authorizedClientService.loadAuthorizedClient(
                    token.getAuthorizedClientRegistrationId(),
                    token.getName()
            );
            if (client != null && client.getAccessToken() != null) {
                HttpHeaders headers = new HttpHeaders();
                headers.setBearerAuth(client.getAccessToken().getTokenValue());
                headers.set(HttpHeaders.ACCEPT, "application/vnd.github+json");
                RequestEntity<Void> req = new RequestEntity<>(
                        headers,
                        HttpMethod.GET,
                        URI.create("https://api.github.com/user/emails")
                );
                var resp = restTemplate.exchange(
                        req,
                        new ParameterizedTypeReference<List<Map<String, Object>>>() {}
                );
                List<Map<String, Object>> emails = resp.getBody();
                if (emails != null) {
                    String fallbackVerified = null;
                    for (Map<String, Object> entry : emails) {
                        boolean verified = Boolean.TRUE.equals(entry.get("verified"));
                        boolean primary = Boolean.TRUE.equals(entry.get("primary"));
                        Object emailObj = entry.get("email");
                        if (verified && emailObj != null && !emailObj.toString().isBlank()) {
                            if (primary) {
                                return new VerifiedEmailResult(emailObj.toString(), true);
                            }
                            if (fallbackVerified == null) {
                                fallbackVerified = emailObj.toString();
                            }
                        }
                    }
                    if (fallbackVerified != null) {
                        return new VerifiedEmailResult(fallbackVerified, true);
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall through if GitHub email API call fails
        }
        Object attrEmail = oauthUser.getAttribute("email");
        return attrEmail != null && !attrEmail.toString().isBlank()
                ? new VerifiedEmailResult(attrEmail.toString(), false)
                : null;
    }

    private String extractSubject(String provider, OAuth2User oauthUser) {
        Object sub = oauthUser.getAttribute("sub");
        if (sub == null && "github".equalsIgnoreCase(provider)) {
            sub = oauthUser.getAttribute("id");
        }
        return sub != null ? sub.toString() : oauthUser.getName();
    }

    private String extractDisplayName(OAuth2User oauthUser, String email) {
        Object name = oauthUser.getAttribute("name");
        if (name == null || name.toString().isBlank()) {
            name = oauthUser.getAttribute("login");
        }
        if (name == null || name.toString().isBlank()) {
            name = email.split("@")[0];
        }
        return name.toString().trim();
    }

    private String generateUniqueUsername(String fullName) {
        String base = (fullName == null ? "student" : fullName)
                .toLowerCase()
                .replaceAll("[^a-z0-9]", "");
        if (base.isEmpty()) base = "student";
        String candidate = base;
        int suffix = 2;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + suffix++;
        }
        return candidate;
    }

    private void redirectWithError(HttpServletResponse response, String errorQuery) throws IOException {
        String base = trimTrailingSlash(frontendUrl);
        response.sendRedirect(base + "/oauth2/callback?error=" + errorQuery);
    }

    private String trimTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private String urlEncode(String val) {
        return URLEncoder.encode(val, StandardCharsets.UTF_8);
    }

    private record VerifiedEmailResult(String email, boolean verified) {}
}
