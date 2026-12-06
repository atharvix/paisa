package com.antiscam.ticketing.repository;

import com.antiscam.ticketing.entity.EmailOutbox;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EmailOutboxRepository extends JpaRepository<EmailOutbox, Long> {
    boolean existsByDedupeKey(String dedupeKey);
}
