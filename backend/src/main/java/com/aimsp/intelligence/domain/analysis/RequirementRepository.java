package com.aimsp.intelligence.domain.analysis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RequirementRepository extends JpaRepository<Requirement, Long> {

    List<Requirement> findByEngagementIdOrderByReqTypeAscReqCodeAsc(Long engagementId);

    Optional<Requirement> findByIdAndEngagementId(Long id, Long engagementId);

    List<Requirement> findByEngagementIdAndReqType(Long engagementId, String reqType);

    boolean existsByEngagementIdAndTitle(Long engagementId, String title);

    void deleteByEngagementId(Long engagementId);
}
