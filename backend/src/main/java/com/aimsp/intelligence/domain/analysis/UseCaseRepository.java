package com.aimsp.intelligence.domain.analysis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UseCaseRepository extends JpaRepository<UseCase, Long> {

    List<UseCase> findByEngagementIdOrderByBusinessValueScoreDescFeasibilityScoreDescCreatedAtDesc(Long engagementId);

    Optional<UseCase> findByIdAndEngagementId(Long id, Long engagementId);

    boolean existsByEngagementIdAndTitle(Long engagementId, String title);

    void deleteByEngagementId(Long engagementId);
}
