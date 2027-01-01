/** Admin CRM notes and customer-tag handlers. */
import { type Env, errorResponse, jsonResponse } from '../../api';
import {
  AdminAssignTagBodySchema,
  AdminCreateNoteBodySchema,
  AdminCreateTagBodySchema,
  AdminUpdateNoteBodySchema,
} from '../../contracts/http-bodies';
import {
  assignTag,
  createNote,
  createTag,
  deleteNote,
  listCustomerTags,
  listNotes,
  listTagCatalog,
  removeTag,
  updateNote,
} from '../../store/crm';
import {
  logAdminAudit,
  storeResponse,
  withAdminBody,
  withAdminContext,
  withAdminQuery,
} from './shared';

/**
 * List CRM notes for one customer.
 *
 * @param request - Incoming GET with required `customerId` query parameter.
 * @param env - Worker bindings.
 * @returns The customer's notes, or 400 when the id is missing.
 */
export async function handleAdminGetNotes(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, async (context, url) => {
    const customerId = url.searchParams.get('customerId');
    if (customerId === null || customerId.length === 0) {
      return errorResponse('Customer ID required', 400);
    }
    return storeResponse(listNotes(env.DB, customerId), 'Failed to load notes', notes =>
      jsonResponse({ request_id: context.requestId, notes })
    );
  });
}

/**
 * Create a CRM note for a customer and audit it.
 *
 * @param request - Incoming POST with note fields.
 * @param env - Worker bindings.
 * @returns Success payload with the new note id.
 */
export async function handleAdminCreateNote(request: Request, env: Env): Promise<Response> {
  return withAdminBody(request, env, AdminCreateNoteBodySchema, async (context, body) => {
    const noteType = body.noteType || 'general';
    return storeResponse(
      createNote(env.DB, {
        customerId: body.customerId,
        content: body.content,
        noteType,
        authorId: context.user.id,
      }),
      'Failed to create note',
      async noteId => {
        await logAdminAudit(env.DB, {
          action: 'admin.note_created',
          userId: context.user.id,
          request,
          resourceType: 'customer_note',
          resourceId: noteId,
          metadata: { customer_id: body.customerId, note_type: noteType },
        });
        return jsonResponse({
          request_id: context.requestId,
          success: true,
          note_id: noteId,
        });
      }
    );
  });
}

/**
 * Update a CRM note and audit it.
 *
 * @param request - Incoming POST with note id and updated fields.
 * @param env - Worker bindings.
 * @returns Success payload.
 */
export async function handleAdminUpdateNote(request: Request, env: Env): Promise<Response> {
  return withAdminBody(request, env, AdminUpdateNoteBodySchema, async (context, body) => {
    return storeResponse(
      updateNote(env.DB, {
        noteId: body.noteId,
        ...(body.content !== undefined && { content: body.content }),
        ...(body.isPinned !== undefined && { isPinned: body.isPinned }),
      }),
      'Failed to update note',
      async result => {
        if (result === 'not-found') {
          return errorResponse('Note not found', 404);
        }
        await logAdminAudit(env.DB, {
          action: 'admin.note_updated',
          userId: context.user.id,
          request,
          resourceType: 'customer_note',
          resourceId: body.noteId,
          metadata: { updated_fields: Object.keys(body).filter(key => key !== 'noteId') },
        });
        return jsonResponse({ request_id: context.requestId, success: true });
      }
    );
  });
}

/**
 * Delete a CRM note and audit it.
 *
 * @param request - Incoming GET-style DELETE with required `noteId` query parameter.
 * @param env - Worker bindings.
 * @returns Success payload, or 400 when the id is missing.
 */
export async function handleAdminDeleteNote(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, async (context, url) => {
    const noteId = url.searchParams.get('noteId');
    if (noteId === null || noteId.length === 0) {
      return errorResponse('Note ID required', 400);
    }
    return storeResponse(deleteNote(env.DB, noteId), 'Failed to delete note', async result => {
      if (result === 'not-found') {
        return errorResponse('Note not found', 404);
      }
      await logAdminAudit(env.DB, {
        action: 'admin.note_deleted',
        userId: context.user.id,
        request,
        resourceType: 'customer_note',
        resourceId: noteId,
      });
      return jsonResponse({ request_id: context.requestId, success: true });
    });
  });
}

/**
 * List the tag catalog.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns All defined tags.
 */
export async function handleAdminGetTags(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, async context => {
    return storeResponse(listTagCatalog(env.DB), 'Failed to load tags', tags =>
      jsonResponse({ request_id: context.requestId, tags })
    );
  });
}

/**
 * List tags assigned to one customer.
 *
 * @param request - Incoming GET with required `customerId` query parameter.
 * @param env - Worker bindings.
 * @returns The customer's tag assignments, or 400 when the id is missing.
 */
export async function handleAdminGetCustomerTags(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, async (context, url) => {
    const customerId = url.searchParams.get('customerId');
    if (customerId === null || customerId.length === 0) {
      return errorResponse('Customer ID required', 400);
    }
    return storeResponse(
      listCustomerTags(env.DB, customerId),
      'Failed to load customer tags',
      tags => jsonResponse({ request_id: context.requestId, tags })
    );
  });
}

/**
 * Create a catalog tag and audit it.
 *
 * @param request - Incoming POST with tag fields.
 * @param env - Worker bindings.
 * @returns Success payload with the new tag id.
 */
export async function handleAdminCreateTag(request: Request, env: Env): Promise<Response> {
  return withAdminBody(request, env, AdminCreateTagBodySchema, async (context, body) => {
    return storeResponse(
      createTag(env.DB, {
        name: body.name,
        ...(body.color !== undefined && { color: body.color }),
        ...(body.description !== undefined && { description: body.description }),
      }),
      'Failed to create tag',
      async tagId => {
        await logAdminAudit(env.DB, {
          action: 'admin.tag_created',
          userId: context.user.id,
          request,
          resourceType: 'customer_tag',
          resourceId: tagId,
          metadata: { name: body.name, color: body.color ?? '#6366f1' },
        });
        return jsonResponse({ request_id: context.requestId, success: true, tag_id: tagId });
      }
    );
  });
}

/**
 * Assign a tag to a customer and audit it.
 *
 * Already-assigned pairs succeed without a duplicate audit row since no state
 * changed.
 *
 * @param request - Incoming POST with customer/tag ids.
 * @param env - Worker bindings.
 * @returns Success payload.
 */
export async function handleAdminAssignTag(request: Request, env: Env): Promise<Response> {
  return withAdminBody(request, env, AdminAssignTagBodySchema, async (context, body) => {
    return storeResponse(
      assignTag(env.DB, {
        customerId: body.customerId,
        tagId: body.tagId,
        assignedBy: context.user.id,
      }),
      'Failed to assign tag',
      async assignment => {
        if (assignment === 'already-assigned') {
          return jsonResponse({
            request_id: context.requestId,
            success: true,
            message: 'Tag already assigned',
          });
        }
        await logAdminAudit(env.DB, {
          action: 'admin.tag_assigned',
          userId: context.user.id,
          request,
          resourceType: 'customer_tag_assignment',
          metadata: { customer_id: body.customerId, tag_id: body.tagId },
        });
        return jsonResponse({ request_id: context.requestId, success: true });
      }
    );
  });
}

/**
 * Remove a tag assignment and audit it.
 *
 * @param request - Incoming DELETE with required `customerId` and `tagId` parameters.
 * @param env - Worker bindings.
 * @returns Success payload, or 400 when ids are missing.
 */
export async function handleAdminRemoveTag(request: Request, env: Env): Promise<Response> {
  return withAdminQuery(request, env, async (context, url) => {
    const customerId = url.searchParams.get('customerId');
    const tagId = url.searchParams.get('tagId');
    if (customerId === null || customerId.length === 0 || tagId === null || tagId.length === 0) {
      return errorResponse('Customer ID and Tag ID required', 400);
    }
    return storeResponse(
      removeTag(env.DB, customerId, tagId),
      'Failed to remove tag',
      async result => {
        if (result === 'not-found') {
          return errorResponse('Tag assignment not found', 404);
        }
        await logAdminAudit(env.DB, {
          action: 'admin.tag_removed',
          userId: context.user.id,
          request,
          resourceType: 'customer_tag_assignment',
          metadata: { customer_id: customerId, tag_id: tagId },
        });
        return jsonResponse({ request_id: context.requestId, success: true });
      }
    );
  });
}
