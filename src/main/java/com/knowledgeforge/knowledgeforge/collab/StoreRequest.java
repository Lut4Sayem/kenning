package com.knowledgeforge.knowledgeforge.collab;

import java.util.List;

/**
 * A store from the collaboration service. authors = user ids that sent edits since its last store.
 * largeDelete: users deleted many board elements since the last store (whiteboard spec 7.3); the stored state is kept as a version first.
 * embeds: pages only, ids of the boards embedded in the page (whiteboard 6.3); null leaves the stored list as it is.
 */
public record StoreRequest(Long baseRevision, Integer baseEpoch, String state, String text, List<String> authors, Boolean largeDelete, List<String> embeds) {
    public StoreRequest(Long baseRevision, Integer baseEpoch, String state, String text, List<String> authors, Boolean largeDelete) {
        this(baseRevision, baseEpoch, state, text, authors, largeDelete, null);
    }

    public StoreRequest(Long baseRevision, Integer baseEpoch, String state, String text, List<String> authors) {
        this(baseRevision, baseEpoch, state, text, authors, null, null);
    }
}
