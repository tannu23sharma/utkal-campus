#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:8080/api}"

register_user() {
  local name="$1" email="$2" dept="$3" course="$4" start_yr="$5" pass_yr="$6"
  curl -s -o /dev/null -X POST "$API_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"fullName\":\"$name\",\"email\":\"$email\",\"password\":\"password123\",\"department\":\"$dept\",\"course\":\"$course\",\"startingYear\":$start_yr,\"passingOutYear\":$pass_yr}" || true
}

login_user() {
  local email="$1"
  curl -s -X POST "$API_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"password123\"}" | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])"
}

seed_post_if_missing() {
  local token="$1" title="$2" content="$3" category="$4" visibility="$5"
  local exists
  exists=$(curl -s "$API_URL/posts?visibility=$visibility" -H "Authorization: Bearer $token" | python3 -c "import sys, json; data=json.load(sys.stdin); print(any(p.get('title') == '''$title''' for p in data))")
  if [ "$exists" = "False" ]; then
    curl -s -o /dev/null -X POST "$API_URL/posts" -H "Authorization: Bearer $token" \
      -F "title=$title" -F "content=$content" -F "category=$category" -F "visibility=$visibility" -F "anonymous=false"
    echo "Seeded: $title"
  else
    echo "Exists: $title"
  fi
}

register_user "Biranchi Kulesika" "bironchi.kulesika@utkal.ac.in" "Computer Science & Applications" "MCA" 2024 2026
register_user "Tanu Sharma" "tanu.sharma@utkal.ac.in" "Computer Science & Applications" "MCA" 2024 2026

TOKEN_BIRONCHI=$(login_user "bironchi.kulesika@utkal.ac.in")
TOKEN_TANU=$(login_user "tanu.sharma@utkal.ac.in")

seed_post_if_missing "$TOKEN_BIRONCHI" \
  "Best notes for Computer Networks Unit 3?" \
  "Anyone has concise notes for TCP congestion control and subnetting? Preparing for next week's internal." \
  "QUESTION" "GLOBAL"

seed_post_if_missing "$TOKEN_BIRONCHI" \
  "Found a silver calculator near Library Reading Room" \
  "Handed over a Casio fx-991ES Plus found on Desk 14 to the library front desk." \
  "LOST_AND_FOUND" "GLOBAL"

seed_post_if_missing "$TOKEN_BIRONCHI" \
  "Campus Hackathon Team Looking for UI/UX Designer" \
  "Building a campus navigation & timetable helper for Utkal TechFest. DM or comment if interested!" \
  "ANNOUNCEMENT" "GLOBAL"

seed_post_if_missing "$TOKEN_TANU" \
  "Lost blue water bottle in CS Seminar Hall" \
  "Left my steel blue bottle near the front row after the AI workshop. Please ping if found." \
  "LOST_AND_FOUND" "GLOBAL"

seed_post_if_missing "$TOKEN_TANU" \
  "AI & ML Study Group Meetup - Friday 4 PM" \
  "We are hosting an informal peer session on PyTorch basics in Room 204. All departments welcome." \
  "ANNOUNCEMENT" "GLOBAL"

seed_post_if_missing "$TOKEN_TANU" \
  "Tips for DBMS Normalization & B+ Trees?" \
  "Any recommended practice problems for BCNF decomposition before the mid-sem?" \
  "QUESTION" "GLOBAL"

seed_post_if_missing "$TOKEN_BIRONCHI" \
  "End-Semester Exam Timetable Released (MCA & MSc)" \
  "The Examination Cell has published the tentative end-semester theory & practical schedule. All students must verify their paper codes by Friday." \
  "ANNOUNCEMENT" "GLOBAL"

seed_post_if_missing "$TOKEN_TANU" \
  "CS Lab Timetable Update: Room 204 Maintenance" \
  "Tomorrow's afternoon Python & ML lab sessions are shifted to Lab 2 (Ground Floor) due to network maintenance." \
  "ANNOUNCEMENT" "GLOBAL"

# Seed cross-profile activities (likes & comments) idempotently
like_post_by_title() {
  local token="$1" title="$2"
  local post_id
  post_id=$(curl -s "$API_URL/posts?visibility=GLOBAL" -H "Authorization: Bearer $token" | python3 -c "import sys, json; data=json.load(sys.stdin); print(next((p['id'] for p in data if p.get('title') == '''$title''' and not p.get('likedByCurrentUser')), ''))")
  if [ -n "$post_id" ]; then
    curl -s -o /dev/null -X POST "$API_URL/posts/$post_id/like" -H "Authorization: Bearer $token"
    echo "Liked: $title"
  fi
}

comment_post_by_title() {
  local token="$1" title="$2" body="$3"
  local post_id
  post_id=$(curl -s "$API_URL/posts?visibility=GLOBAL" -H "Authorization: Bearer $token" | python3 -c "import sys, json; data=json.load(sys.stdin); print(next((p['id'] for p in data if p.get('title') == '''$title'''), ''))")
  if [ -n "$post_id" ]; then
    local has_comment
    has_comment=$(curl -s "$API_URL/posts/$post_id/comments" -H "Authorization: Bearer $token" | python3 -c "import sys, json; data=json.load(sys.stdin); print(any(c.get('content') == '''$body''' for c in data))")
    if [ "$has_comment" = "False" ]; then
      curl -s -o /dev/null -X POST "$API_URL/posts/$post_id/comments" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "{\"content\":\"$body\"}"
      echo "Commented on: $title"
    fi
  fi
}

like_post_by_title "$TOKEN_BIRONCHI" "AI & ML Study Group Meetup - Friday 4 PM"
comment_post_by_title "$TOKEN_BIRONCHI" "AI & ML Study Group Meetup - Friday 4 PM" "Count me in! Bringing my laptop."

like_post_by_title "$TOKEN_TANU" "Best notes for Computer Networks Unit 3?"
comment_post_by_title "$TOKEN_TANU" "Best notes for Computer Networks Unit 3?" "I have summarized slides for TCP Reno & Vegas—will upload to Resources tonight."

echo "Seed complete."
