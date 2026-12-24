-- ============================================================================
-- Migration 002: Strict Row-Level Security (RLS) Policies
-- ============================================================================

BEGIN;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_otp_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users: public profile read, self-only update
DROP POLICY IF EXISTS users_select_public ON users;
CREATE POLICY users_select_public ON users FOR SELECT USING (true);

DROP POLICY IF EXISTS users_update_self ON users;
CREATE POLICY users_update_self ON users FOR UPDATE
    USING (id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

-- User Identities: strictly self-scoped
DROP POLICY IF EXISTS user_identities_self ON user_identities;
CREATE POLICY user_identities_self ON user_identities FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

-- Sensitive OTP & verification tokens: deny all direct client-role access
DROP POLICY IF EXISTS password_otp_deny_client ON password_otp_tokens;
CREATE POLICY password_otp_deny_client ON password_otp_tokens FOR ALL
    USING (false)
    WITH CHECK (false);

DROP POLICY IF EXISTS email_verification_deny_client ON email_verification_tokens;
CREATE POLICY email_verification_deny_client ON email_verification_tokens FOR ALL
    USING (false)
    WITH CHECK (false);

-- Posts: public read, author-only mutations
DROP POLICY IF EXISTS posts_select_all ON posts;
CREATE POLICY posts_select_all ON posts FOR SELECT USING (true);

DROP POLICY IF EXISTS posts_insert_own ON posts;
CREATE POLICY posts_insert_own ON posts FOR INSERT
    WITH CHECK (author_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

DROP POLICY IF EXISTS posts_modify_own ON posts;
CREATE POLICY posts_modify_own ON posts FOR UPDATE
    USING (author_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

DROP POLICY IF EXISTS posts_delete_own ON posts;
CREATE POLICY posts_delete_own ON posts FOR DELETE
    USING (author_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

-- Comments: public read, author-only insert/delete
DROP POLICY IF EXISTS comments_select_all ON comments;
CREATE POLICY comments_select_all ON comments FOR SELECT USING (true);

DROP POLICY IF EXISTS comments_insert_own ON comments;
CREATE POLICY comments_insert_own ON comments FOR INSERT
    WITH CHECK (author_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

DROP POLICY IF EXISTS comments_delete_own ON comments;
CREATE POLICY comments_delete_own ON comments FOR DELETE
    USING (author_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

-- Academic Resources: public read, uploader-only mutations
DROP POLICY IF EXISTS resources_select_all ON academic_resources;
CREATE POLICY resources_select_all ON academic_resources FOR SELECT USING (true);

DROP POLICY IF EXISTS resources_modify_own ON academic_resources;
CREATE POLICY resources_modify_own ON academic_resources FOR ALL
    USING (uploaded_by_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (uploaded_by_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

-- Likes, Bookmarks & Notifications: strictly user-scoped
DROP POLICY IF EXISTS post_likes_own ON post_likes;
CREATE POLICY post_likes_own ON post_likes FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

DROP POLICY IF EXISTS comment_likes_own ON comment_likes;
CREATE POLICY comment_likes_own ON comment_likes FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

DROP POLICY IF EXISTS comment_bookmarks_own ON comment_bookmarks;
CREATE POLICY comment_bookmarks_own ON comment_bookmarks FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

DROP POLICY IF EXISTS notifications_own ON notifications;
CREATE POLICY notifications_own ON notifications FOR ALL
    USING (recipient_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint)
    WITH CHECK (recipient_id = NULLIF(current_setting('app.current_user_id', true), '')::bigint);

COMMIT;
