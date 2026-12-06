package com.antiscam.ticketing.repository;

import com.antiscam.ticketing.entity.Ticket;
import com.antiscam.ticketing.entity.TicketStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, Long> {
    List<Ticket> findByUserId(Long userId);
    List<Ticket> findByEventId(Long eventId);
    Optional<Ticket> findByTicketNumber(String ticketNumber);
    Optional<Ticket> findByIdempotencyKey(String idempotencyKey);
    long countByEventId(Long eventId);
    long countByEventIdAndStatus(Long eventId, TicketStatus status);
    long countByEventIdAndStatusIn(Long eventId, Collection<TicketStatus> statuses);
    long countByEventIdAndStatusNotIn(Long eventId, Collection<TicketStatus> statuses);

    List<Ticket> findByEventIdAndStatusIn(Long eventId, Collection<TicketStatus> statuses);

    List<Ticket> findByEventIdAndUserIdOrderByCreatedAtDesc(Long eventId, Long userId);

    @Query("SELECT t FROM Ticket t WHERE t.event.id = :eventId ORDER BY CASE WHEN t.status = 'PENDING_APPROVAL' THEN 0 ELSE 1 END, t.createdAt DESC")
    List<Ticket> findRegistrationsForHost(@Param("eventId") Long eventId);

    @Query("SELECT DISTINCT t.user.id FROM Ticket t WHERE t.event.id = :eventId AND t.status IN :statuses")
    List<Long> findHolderIds(@Param("eventId") Long eventId, @Param("statuses") Collection<TicketStatus> statuses);
}
