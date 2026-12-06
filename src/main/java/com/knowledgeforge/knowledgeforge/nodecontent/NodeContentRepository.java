package com.knowledgeforge.knowledgeforge.nodecontent;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.util.Optional;

public interface NodeContentRepository extends MongoRepository<NodeContent, String> {
    /** The whole document minus the board preview (up to 200 KB), for every read that works on the state. */
    @Query(value = "{'_id': ?0}", fields = "{'preview': 0}")
    Optional<NodeContent> findWithoutPreview(String id);
}
