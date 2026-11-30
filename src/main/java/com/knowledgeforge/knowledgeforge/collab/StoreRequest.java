package com.knowledgeforge.knowledgeforge.collab;

import java.util.List;

/**
 * A store from the collaboration service. authors = user ids that sent edits since its last store.
 * largeDelete: users deleted many board elements since the last store (whiteboard spec 7.3); the stored state is kept as a version first.
 */
public record StoreRequest(Long baseRevision, Integer baseEpoch, String state, String text, List<String> authors, Boolean largeDelete) {
    public StoreRequest(Long baseRevision, Integer baseEpoch, String state, String text, List<String> authors) {
        this(baseRevision, baseEpoch, state, text, authors, null);
    }
}
