package com.aimsp.intelligence.domain.architecture;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ArchitectureDecisionRecordRepository extends JpaRepository<ArchitectureDecisionRecord, Long> {

    List<ArchitectureDecisionRecord> findByEngagementIdOrderByCreatedAtDesc(Long engagementId);

    Optional<ArchitectureDecisionRecord> findByIdAndEngagementId(Long id, Long engagementId);

    void deleteByEngagementId(Long engagementId);
}
