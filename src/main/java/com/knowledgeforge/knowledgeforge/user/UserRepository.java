package com.knowledgeforge.knowledgeforge.user;

import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;

public interface UserRepository extends MongoRepository<User, String> {

    Optional<User> findByEmail(String email);

    Optional<User> findByGoogleSub(String googleSub);

    long countByDemoExpiresAtNotNull();

    java.util.List<User> findByDemoExpiresAtBefore(java.util.Date now);

}