package com.aimsp.intelligence.domain.architecture;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ArchitectureQaLogRepository extends JpaRepository<ArchitectureQaLog, Long> {

    List<ArchitectureQaLog> findByRevisionIdOrderByCreatedAtDesc(Long revisionId);

    List<ArchitectureQaLog> findByEngagementIdOrderByCreatedAtDesc(Long engagementId);

    Optional<ArchitectureQaLog> findByIdAndEngagementId(Long id, Long engagementId);

    void deleteByEngagementId(Long engagementId);
}
