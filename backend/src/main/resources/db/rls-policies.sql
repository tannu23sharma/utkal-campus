-- Utkal Campus PostgreSQL Row-Level Security (RLS) Policies
-- Apply when using session-scoped app.current_user_id

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_bookmarks ENABLE ROW LEVEL SECURITY;

-- Users: public read, self-only update (username immutable)
CREATE POLICY users_select_public ON users FOR SELECT USING (true);
CREATE POLICY users_update_self ON users FOR UPDATE
    USING (id = current_setting('app.current_user_id', true)::bigint)
    WITH CHECK (id = current_setting('app.current_user_id', true)::bigint);

-- Posts: public read, author-only insert/update/delete
CREATE POLICY posts_select_all ON posts FOR SELECT USING (true);
CREATE POLICY posts_insert_own ON posts FOR INSERT
    WITH CHECK (author_id = current_setting('app.current_user_id', true)::bigint);
CREATE POLICY posts_modify_own ON posts FOR UPDATE
    USING (author_id = current_setting('app.current_user_id', true)::bigint);
CREATE POLICY posts_delete_own ON posts FOR DELETE
    USING (author_id = current_setting('app.current_user_id', true)::bigint);

-- Comments: public read, author-only insert/delete
CREATE POLICY comments_select_all ON comments FOR SELECT USING (true);
CREATE POLICY comments_insert_own ON comments FOR INSERT
    WITH CHECK (author_id = current_setting('app.current_user_id', true)::bigint);
CREATE POLICY comments_delete_own ON comments FOR DELETE
    USING (author_id = current_setting('app.current_user_id', true)::bigint);

-- Likes & Bookmarks: user-scoped
CREATE POLICY post_likes_own ON post_likes FOR ALL
    USING (user_id = current_setting('app.current_user_id', true)::bigint)
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::bigint);
CREATE POLICY comment_likes_own ON comment_likes FOR ALL
    USING (user_id = current_setting('app.current_user_id', true)::bigint)
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::bigint);
CREATE POLICY comment_bookmarks_own ON comment_bookmarks FOR ALL
    USING (user_id = current_setting('app.current_user_id', true)::bigint)
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::bigint);
