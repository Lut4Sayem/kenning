import { createNode, type NodeDetail } from '../api/nodes'

/** WB 7.9: a new board right after this one, under the same parent (a board embedded in a page stays a child of that page). */
export const continueBoard = (node: NodeDetail): Promise<NodeDetail> =>
  createNode(node.spaceId, { parentId: node.parentId, afterId: node.id, title: `${node.title || 'Untitled'} (2)`, type: 'BOARD' })
