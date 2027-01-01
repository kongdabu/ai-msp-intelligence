package com.aimsp.intelligence.domain.facing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StakeholderRepository extends JpaRepository<Stakeholder, Long> {

    List<Stakeholder> findByEngagementIdOrderByCreatedAtAsc(Long engagementId);

    Optional<Stakeholder> findByIdAndEngagementId(Long id, Long engagementId);

    long countByEngagementId(Long engagementId);

    void deleteByEngagementId(Long engagementId);
}
