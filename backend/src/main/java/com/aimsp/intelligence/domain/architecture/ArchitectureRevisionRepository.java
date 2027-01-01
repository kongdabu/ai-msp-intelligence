package com.aimsp.intelligence.domain.architecture;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ArchitectureRevisionRepository extends JpaRepository<ArchitectureRevision, Long> {

    List<ArchitectureRevision> findByEngagementIdOrderByVersionNoDesc(Long engagementId);

    List<ArchitectureRevision> findAllByOrderByCreatedAtDesc();

    Optional<ArchitectureRevision> findByIdAndEngagementId(Long id, Long engagementId);

    Optional<ArchitectureRevision> findTopByEngagementIdOrderByVersionNoDesc(Long engagementId);

    void deleteByEngagementId(Long engagementId);
}
