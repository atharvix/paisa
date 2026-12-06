package com.antiscam.ticketing.repository;

import com.antiscam.ticketing.entity.UserNotificationPrefs;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface UserNotificationPrefsRepository extends JpaRepository<UserNotificationPrefs, Long> {
    List<UserNotificationPrefs> findByUserIdIn(Collection<Long> userIds);
}
