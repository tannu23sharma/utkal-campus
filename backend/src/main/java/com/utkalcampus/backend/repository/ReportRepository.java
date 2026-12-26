package com.utkalcampus.backend.repository;

import com.utkalcampus.backend.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {
    boolean existsByPostIdAndReporterId(Long postId, Long reporterId);
    List<Report> findByResolvedFalseOrderByCreatedAtDesc();
    List<Report> findByPostId(Long postId);
}