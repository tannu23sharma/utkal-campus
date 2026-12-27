-- ============================================================================
-- Utkal Campus - Development Seed Data (utkal_campus)
-- Run immediately after schema.sql.
-- ============================================================================

BEGIN;

-- 0. Official Utkal University Departments & Courses (Deduplicated Allowlists)
INSERT INTO departments (id, code, name, faculty, is_active) VALUES
(1,  'PG-AAE',         'Analytical and Applied Economics',                      'Arts, Humanities & Social Sciences', true),
(2,  'PG-AIHCA',       'Ancient Indian History, Culture and Archaeology',       'Arts, Humanities & Social Sciences', true),
(3,  'PG-ANTH',        'Anthropology',                                          'Arts, Humanities & Social Sciences', true),
(4,  'PG-ENG',         'English',                                               'Arts, Humanities & Social Sciences', true),
(5,  'PG-GEOG',        'Geography',                                             'Arts, Humanities & Social Sciences', true),
(6,  'PG-HIST',        'History',                                               'Arts, Humanities & Social Sciences', true),
(7,  'PG-LAW',         'Law',                                                   'Arts, Humanities & Social Sciences', true),
(8,  'PG-LIS',         'Library and Information Science',                       'Arts, Humanities & Social Sciences', true),
(9,  'PG-ODIA',        'Odia',                                                  'Arts, Humanities & Social Sciences', true),
(10, 'PG-PHIL',        'Philosophy',                                            'Arts, Humanities & Social Sciences', true),
(11, 'PG-POLSCI',      'Political Science',                                     'Arts, Humanities & Social Sciences', true),
(12, 'PG-PSY',         'Psychology',                                            'Arts, Humanities & Social Sciences', true),
(13, 'PG-PUBADM',      'Public Administration',                                 'Arts, Humanities & Social Sciences', true),
(14, 'PG-SANS',        'Sanskrit',                                              'Arts, Humanities & Social Sciences', true),
(15, 'PG-SOC',         'Sociology',                                             'Arts, Humanities & Social Sciences', true),
(16, 'PG-UDTE',        'University Department Teacher Education',               'Arts, Humanities & Social Sciences', true),
(17, 'PG-WS',          'School of Women''s Studies',                            'Arts, Humanities & Social Sciences', true),
(18, 'PG-BIOTECH',     'Biotechnology',                                         'Science & Technology', true),
(19, 'PG-BOT',         'Botany',                                                'Science & Technology', true),
(20, 'PG-CHEM',        'Chemistry',                                             'Science & Technology', true),
(21, 'PG-CSA',         'Computer Science & Applications',                       'Science & Technology', true),
(22, 'PG-GEOL',        'Geology',                                               'Science & Technology', true),
(23, 'PG-MATH',        'Mathematics',                                           'Science & Technology', true),
(24, 'PG-PHYS',        'Physics',                                               'Science & Technology', true),
(25, 'PG-STAT',        'Statistics',                                            'Science & Technology', true),
(26, 'PG-ZOO',         'Zoology',                                               'Science & Technology', true),
(27, 'PG-UDPS',        'University Department of Pharmaceutical Sciences',      'Science & Technology', true),
(28, 'PG-BA',          'Business Administration',                               'Business Studies & Management', true),
(29, 'PG-COM',         'Commerce',                                              'Business Studies & Management', true),
(30, 'PG-PMIR',        'Personnel Management and Industrial Relations',         'Business Studies & Management', true),
(31, 'RC-CHANDIKHOLE', 'Rural Campus (Chandikhole)',                            'Rural Campus & Interdisciplinary', true),
(32, 'SFC-ENVSCI',     'Environmental Science',                                 'Rural Campus & Interdisciplinary', true),
(33, 'SFC-JOUR',       'Journalism and Mass Communication',                     'Rural Campus & Interdisciplinary', true);

INSERT INTO courses (id, code, name, short_name, department_id, programme_type, is_active) VALUES
(1,  'CRS-MA-AAE',       'M.A. in Analytical and Applied Economics',                      'MA Economics',         1,  'PG',           true),
(2,  'CRS-MA-AIHCA',     'M.A. in Ancient Indian History, Culture and Archaeology',       'MA AIHCA',             2,  'PG',           true),
(3,  'CRS-MA-ANTH',      'M.A./M.Sc. in Anthropology',                                    'MA/MSc Anthropology',  3,  'PG',           true),
(4,  'CRS-MA-ENG',       'M.A. in English',                                               'MA English',           4,  'PG',           true),
(5,  'CRS-MA-GEOG',      'M.A./M.Sc. in Geography',                                       'MA/MSc Geography',     5,  'PG',           true),
(6,  'CRS-MA-HIST',      'M.A. in History',                                               'MA History',           6,  'PG',           true),
(7,  'CRS-LLM',          'LL.M.',                                                         'LL.M.',                7,  'PG',           true),
(8,  'CRS-PHD-LAW',      'Ph.D. in Law',                                                  'Ph.D. Law',            7,  'PHD',          true),
(9,  'CRS-MLIS',         'Master of Library and Information Science (MLIS)',              'MLIS',                 8,  'PG',           true),
(10, 'CRS-MA-ODIA',      'M.A. in Odia',                                                  'MA Odia',              9,  'PG',           true),
(11, 'CRS-MA-PHIL',      'M.A. in Philosophy',                                            'MA Philosophy',        10, 'PG',           true),
(12, 'CRS-MA-POLSCI',    'M.A. in Political Science',                                     'MA Political Science', 11, 'PG',           true),
(13, 'CRS-MA-PSY',       'M.A. in Psychology',                                            'MA Psychology',        12, 'PG',           true),
(14, 'CRS-MA-PUBADM',    'M.A. in Public Administration',                                 'MA Public Admin',      13, 'PG',           true),
(15, 'CRS-MA-SANS',      'M.A. in Sanskrit',                                              'MA Sanskrit',          14, 'PG',           true),
(16, 'CRS-MA-SOC',       'M.A. in Sociology',                                             'MA Sociology',         15, 'PG',           true),
(17, 'CRS-BED',          'B.Ed.',                                                         'B.Ed.',                16, 'PG',           true),
(18, 'CRS-MED',          'M.Ed.',                                                         'M.Ed.',                16, 'PG',           true),
(19, 'CRS-INT-BABED',    '4 Year Integrated B.A. B.Ed.',                                  'Integrated B.A. B.Ed.',16, 'INTEGRATED',   true),
(20, 'CRS-INT-BSCBED',   '4 Year Integrated B.Sc. B.Ed.',                                 'Integrated B.Sc. B.Ed.',16,'INTEGRATED',   true),
(21, 'CRS-MA-WS',        'M.A. in Women''s Studies',                                      'MA Women''s Studies',  17, 'SFC',          true),
(22, 'CRS-MSC-BIOTECH',  'M.Sc. in Biotechnology',                                        'M.Sc. Biotechnology',  18, 'PG',           true),
(23, 'CRS-MSC-BOT',      'M.Sc. in Botany',                                               'M.Sc. Botany',         19, 'PG',           true),
(24, 'CRS-MSC-CHEM',     'M.Sc. in Chemistry',                                            'M.Sc. Chemistry',      20, 'PG',           true),
(25, 'CRS-MCA',          'MCA',                                                           'MCA',                  21, 'PG',           true),
(26, 'CRS-IMCA',         '5 Years Integrated Master in Computer Application',             'IMCA',                 21, 'INTEGRATED',   true),
(27, 'CRS-MSC-CS',       'M.Sc. In Computer Science',                                     'M.Sc. CS',             21, 'SFC',          true),
(28, 'CRS-MTECH-CSE',    'M.Tech. in Computer Science & Engineering',                     'M.Tech CSE',           21, 'SFC',          true),
(29, 'CRS-PHD-CSA',      'Ph.D. in Computer Science & Applications',                      'Ph.D. CSA',            21, 'PHD',          true),
(30, 'CRS-MSC-GEOL',     'M.Sc. in Geology',                                              'M.Sc. Geology',        22, 'PG',           true),
(31, 'CRS-MSC-MATH',     'M.A./M.Sc. in Mathematics',                                     'MA/MSc Mathematics',   23, 'PG',           true),
(32, 'CRS-MSC-PHYS',     'M.Sc. in Physics',                                              'M.Sc. Physics',        24, 'PG',           true),
(33, 'CRS-MSC-STAT',     'M.A./M.Sc. in Statistics',                                      'MA/MSc Statistics',    25, 'PG',           true),
(34, 'CRS-MTECH-IT',     'M.Tech. in Information Technology',                             'M.Tech IT',            25, 'PPP',          true),
(35, 'CRS-MSC-ZOO',      'M.Sc. in Zoology',                                              'M.Sc. Zoology',        26, 'PG',           true),
(36, 'CRS-MPHARM',       'Master Degree In Pharmacy',                                     'M.Pharm',              27, 'SFC',          true),
(37, 'CRS-BPHARM',       'Bachelor Degree In Pharmacy',                                   'B.Pharm',              27, 'UG',           true),
(38, 'CRS-MBA',          'MBA',                                                           'MBA',                  28, 'PG',           true),
(39, 'CRS-IMBA',         '5 Years Integrated Course in Master of Business Administration','IMBA',                 28, 'INTEGRATED',   true),
(40, 'CRS-MBA-FM',       'MBA in Financial Management',                                   'MBA (FM)',             28, 'SFC',          true),
(41, 'CRS-MBA-AB',       'MBA (Agribusiness)',                                            'MBA (Agribusiness)',   28, 'PPP',          true),
(42, 'CRS-MCOM',         'M.Com.',                                                        'M.Com.',               29, 'PG',           true),
(43, 'CRS-PMIR',         'MBA in Personnel Management and Industrial Relations',          'MBA (PMIR)',           30, 'PG',           true),
(44, 'CRS-MBA-RM',       'MBA in Rural Management',                                       'MBA (RM)',             31, 'RURAL_CAMPUS', true),
(45, 'CRS-MPH',          'Master of Public Health (MPH)',                                 'MPH',                  31, 'RURAL_CAMPUS', true),
(46, 'CRS-MSW',          'Master of Social Work (MSW)',                                   'MSW',                  31, 'RURAL_CAMPUS', true),
(47, 'CRS-MSC-ENV',      'M.Sc. in Environmental Science',                                'M.Sc. Env. Science',   32, 'SFC',          true),
(48, 'CRS-MJMC',         'M.A. in Journalism and Mass Communication',                     'MJMC',                 33, 'SFC',          true);

-- 1. Users (password for dev accounts: "Password123!")
INSERT INTO users (
    id, campus_id, username, email, password, password_login_enabled,
    email_verified, full_name, bio, department_id, course_id,
    starting_year, passing_out_year, profile_completed, role, created_at
) VALUES
(
    1, 'UTK-2024-001', 'biranchikulesika', 'biranchikulesika@gmail.com',
    '$2a$10$eub9dZs8iujsaBtG2oPMeezMKrzhUal4ZxIBhhPDdsA8Wjd0mN2/i',
    true, true, 'Biranchi Kulesika',
    'IMCA student at Utkal University. Building campus tools and sharing notes.',
    21, 26, 2024, 2026, true, 'ADMIN',
    now() - interval '14 days'
),
(
    2, 'UTK-2024-002', 'ananyadas', 'ananya@utkal.ac.in',
    '$2a$10$eub9dZs8iujsaBtG2oPMeezMKrzhUal4ZxIBhhPDdsA8Wjd0mN2/i',
    true, true, 'Ananya Das',
    'M.Sc. Physics student at Utkal University.',
    24, 32, 2024, 2026, true, 'STUDENT',
    now() - interval '10 days'
),
(
    3, 'UTK-2023-014', 'rohanpatra', 'rohan@utkal.ac.in',
    '$2a$10$eub9dZs8iujsaBtG2oPMeezMKrzhUal4ZxIBhhPDdsA8Wjd0mN2/i',
    true, true, 'Rohan Patra',
    'Integrated MCA · Systems & Networks.',
    21, 26, 2023, 2028, true, 'STUDENT',
    now() - interval '7 days'
);

-- 2. Posts (Standalone Question, 3-Part Thread, Announcements, Lost & Found)
INSERT INTO posts (
    id, public_id, author_id, title, content, category, visibility,
    department, issued_by, announcement_tag, lost_found_status, anonymous,
    thread_id, parent_post_id, thread_position, created_at
) VALUES
(
    1, 'p1a2b3c4d5e6', 1,
    'Best notes for Computer Networks Unit 3?',
    'Anyone have clean handwritten notes for TCP congestion control and sliding window protocols?

Preparing for internals next week and would really appreciate a PDF or summary.',
    'QUESTION', 'GLOBAL', NULL, NULL, NULL, NULL, false,
    NULL, NULL, NULL, now() - interval '2 days'
),
(
    2, 't1a2b3c4d501', 3,
    'How to get your Utkal Library card renewed quickly',
    'Quick guide for first-year students renewing their Parija Library card this semester:

1. Carry your current fee receipt and ID card to Counter 2.',
    'QUESTION', 'GLOBAL', NULL, NULL, NULL, NULL, false,
    'th9988776655', NULL, 0, now() - interval '1 day'
),
(
    3, 't1a2b3c4d502', 3,
    'Part 2: Department stamp',
    '2. Get the department office stamp before 1:30 PM (they close for lunch right after).',
    'QUESTION', 'GLOBAL', NULL, NULL, NULL, NULL, false,
    'th9988776655', 2, 1, now() - interval '23 hours'
),
(
    4, 't1a2b3c4d503', 3,
    'Part 3: Digital barcode',
    '3. Once updated, your barcode works for e-journals on campus Wi-Fi too.',
    'QUESTION', 'GLOBAL', NULL, NULL, NULL, NULL, false,
    'th9988776655', 3, 2, now() - interval '22 hours'
),
(
    5, 'a1b2c3d4e5f6', 1,
    'Even Semester Examination Form Fill-up Schedule',
    'Students of all PG departments are informed that form fill-up for the upcoming Even Semester examinations closes on Friday at 4:00 PM.

Please verify your subject codes on the notice board before submitting.',
    'ANNOUNCEMENT', 'GLOBAL', NULL, 'Controller of Examinations', 'EXAM', NULL, false,
    NULL, NULL, NULL, now() - interval '18 hours'
),
(
    6, 'a2b3c4d5e6f7', 1,
    'Annual Tech & Science Symposium: Call for Volunteers',
    'Registrations are open for student volunteers for next month''s campus symposium at MKCG Auditorium.',
    'ANNOUNCEMENT', 'GLOBAL', NULL, 'Student Activity Centre', 'EVENT', NULL, false,
    NULL, NULL, NULL, now() - interval '12 hours'
),
(
    7, 'lf1122334455', 2,
    '[LOST] Blue Casio Calculator near Reading Room',
    'Left a blue fx-991ES Plus calculator on the second-floor reading room desk around 3 PM yesterday.

Location: Parija Library 2nd Floor',
    'LOST_AND_FOUND', 'GLOBAL', NULL, NULL, NULL, 'LOST', false,
    NULL, NULL, NULL, now() - interval '6 hours'
),
(
    8, 'lf2233445566', 1,
    '[FOUND] Silver Steel Water Bottle',
    'Found a Milton silver stainless steel bottle left near the front row seats after the seminar.

Location: MKCG Auditorium Steps',
    'LOST_AND_FOUND', 'GLOBAL', NULL, NULL, NULL, 'FOUND', false,
    NULL, NULL, NULL, now() - interval '4 hours'
),
(
    9, 'lf3344556677', 3,
    '[LOST] Black Leather Wallet',
    'Dropped a black leather wallet containing a student bus pass; already collected from the office.

Location: Computer Science Lobby',
    'LOST_AND_FOUND', 'GLOBAL', NULL, NULL, NULL, 'RESOLVED', false,
    NULL, NULL, NULL, now() - interval '2 days'
);

INSERT INTO posts (
    id, public_id, author_id, title, content, category, visibility,
    department, target_course_id, issued_by, announcement_tag, lost_found_status, anonymous,
    thread_id, parent_post_id, thread_position, created_at
) VALUES
(
    10, 'imca11223344', 1,
    'IMCA Lab Practical Timetable Update',
    'Tomorrow''s Java lab session for IMCA moves from Lab 1 to Lab 3 at 10:30 AM.',
    'QUESTION', 'DEPARTMENT', 'Computer Science and Applications', 26, NULL, NULL, NULL, false,
    NULL, NULL, NULL, now() - interval '2 hours'
);

-- 3. Comments & Nested Replies
INSERT INTO comments (
    id, public_id, post_id, author_id, parent_comment_id, reply_to_name, content, created_at
) VALUES
(
    1, 'c11111111111', 1, 2, NULL, NULL,
    'I uploaded Unit 3 slides and Tanenbaum summary notes in the Resources tab yesterday!',
    now() - interval '1 day 18 hours'
),
(
    2, 'c22222222222', 1, 1, 1, 'Ananya Das',
    'Found them! Thank you so much, this covers everything for Monday.',
    now() - interval '1 day 16 hours'
),
(
    3, 'c33333333333', 1, 3, 1, 'Ananya Das',
    'Adding the flow-control diagrams to that folder later tonight too.',
    now() - interval '1 day 12 hours'
),
(
    4, 'c44444444444', 5, 2, NULL, NULL,
    'Is the late-fee window open until Monday?',
    now() - interval '10 hours'
);

-- 4. Likes & Bookmarks
INSERT INTO post_likes (post_id, user_id) VALUES
(1, 2), (1, 3), (2, 1), (2, 2), (5, 2), (5, 3);

INSERT INTO comment_likes (comment_id, user_id) VALUES
(1, 1), (1, 3), (2, 2);

INSERT INTO comment_bookmarks (comment_id, user_id) VALUES
(1, 1);

-- 5. Academic Resources
INSERT INTO academic_resources (
    id, public_id, uploaded_by_id, course_id, course_short_slug, title, subject_name, subject_slug, semester, academic_year, year_slug,
    type, file_url, original_file_name, created_at
) VALUES
(
    1, 'r11111111111', 2, 25, 'mca', 'Computer Networks Unit 3 Summary', 'Computer Networks', 'computer-networks',
    2, '2025-26', '2025-26',
    'NOTES', '/uploads/resources/mca/2025-26/computer-networks/r11111111111.pdf', 'cn-unit3-summary.pdf', now() - interval '2 days'
),
(
    2, 'r22222222222', 1, 26, 'imca', 'Operating Systems PYQ 2024', 'Operating Systems', 'operating-systems',
    2, '2024-25', '2024-25',
    'PYQ', '/uploads/resources/imca/2024-25/operating-systems/r22222222222.pdf', 'os-pyq-2024.pdf', now() - interval '5 days'
);

-- 6. Sync Identity Sequences
SELECT setval(pg_get_serial_sequence('departments', 'id'), COALESCE((SELECT MAX(id) FROM departments), 1));
SELECT setval(pg_get_serial_sequence('courses', 'id'), COALESCE((SELECT MAX(id) FROM courses), 1));
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1));
SELECT setval(pg_get_serial_sequence('posts', 'id'), COALESCE((SELECT MAX(id) FROM posts), 1));
SELECT setval(pg_get_serial_sequence('comments', 'id'), COALESCE((SELECT MAX(id) FROM comments), 1));
SELECT setval(pg_get_serial_sequence('academic_resources', 'id'), COALESCE((SELECT MAX(id) FROM academic_resources), 1));

DO $$
BEGIN
    IF to_regclass('storage.buckets') IS NOT NULL THEN
        INSERT INTO storage.buckets (id, name, public)
        VALUES
            ('utkal-resources', 'utkal-resources', false),
            ('utkal-resource-previews', 'utkal-resource-previews', false),
            ('utkal-media', 'utkal-media', false),
            ('utkal-avatars', 'utkal-avatars', false)
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

COMMIT;
