package com.utkalcampus.backend.security;

import com.utkalcampus.backend.entity.PostVisibility;
import com.utkalcampus.backend.repository.PostRepository;
import com.utkalcampus.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

import java.util.Map;

@Component
public class PostAccessInterceptor implements HandlerInterceptor {
    private final PostRepository posts;
    private final UserRepository users;

    public PostAccessInterceptor(PostRepository posts, UserRepository users) {
        this.posts = posts;
        this.users = users;
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) throws Exception {
        var vars = (Map<?, ?>) req.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        if (vars == null || vars.get("postId") == null || req.getUserPrincipal() == null) return true;

        var post = posts.findById(Long.valueOf(vars.get("postId").toString())).orElse(null);
        if (post != null && post.isHidden()) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return false;
        }
        if (post == null || post.getVisibility() != PostVisibility.DEPARTMENT) return true;

        var user = users.findByEmail(req.getUserPrincipal().getName()).orElse(null);
        boolean allowed = user != null && (post.getAuthor().getId().equals(user.getId())
                || (post.getDepartment() != null && post.getDepartment().equals(user.getDepartment())));
        if (!allowed) res.sendError(HttpServletResponse.SC_FORBIDDEN);
        return allowed;
    }
}