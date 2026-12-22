import { verifyBearerUser } from './auth.ts';
import {
  enforceHttpMethod,
  getHeader,
  readJsonBody,
  sendJson,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from './httpUtils.ts';
import {
  isValidUuid,
  validateAdminReviewPayload,
} from '../src/utils/doctorApplicationUtils.ts';

const DOC_BUCKET = 'doctor-application-documents';
const SIGNED_URL_TTL_SECONDS = 120;

function readQueryParam(req: NodeHttpRequest, key: string): string | null {
  try {
    const rawUrl = (req as { url?: string }).url ?? '/';
    const parsed = new URL(rawUrl, 'http://localhost');
    return parsed.searchParams.get(key);
  } catch {
    return null;
  }
}

function formatDbError(
  err: { code?: string | null; message?: string | null } | null | undefined,
  fallback: string
): { status: number; message: string } {
  const code = (err?.code ?? '').toUpperCase();
  const msg = (err?.message ?? '').toLowerCase();
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  ) {
    return {
      status: 503,
      message:
        'Doctor application tables are not installed yet. Run supabase/migrations/0010_doctor_applications_workflow.sql in your Supabase SQL Editor.',
    };
  }
  if (code === '42501' || msg.includes('permission denied')) {
    return {
      status: 403,
      message:
        'Database permission denied for doctor application tables. Ensure migrations 0010 and 0011 are applied and your account has the admin role.',
    };
  }
  return { status: 500, message: err?.message ? `${fallback}: ${err.message}` : fallback };
}

export async function handleAdminDoctorApplicationsRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET', 'POST'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, { error: 'Authentication required.' }, 'no-store');
    return;
  }
  if (verified.isSuspended || !verified.isAdmin) {
    sendJson(res, 403, { error: 'Administrator privileges required.' }, 'no-store');
    return;
  }

  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const detailId = readQueryParam(req, 'id');
    const historyMode = readQueryParam(req, 'view') === 'history';

    try {
      if (historyMode) {
        const page = Math.max(1, Number(readQueryParam(req, 'page') || 1) || 1);
        const pageSize = Math.min(50, Math.max(5, Number(readQueryParam(req, 'pageSize') || 20) || 20));
        const from = (page - 1) * pageSize;
        const to = from + pageSize - 1;

        const { data, count, error } = await verified.client
          .from('doctor_application_history')
          .select('id, application_id, previous_status, new_status, action_type, actor_id, notes, credentials_confirmed, created_at', {
            count: 'exact',
          })
          .order('created_at', { ascending: false })
          .range(from, to);

        if (error) {
          const mapped = formatDbError(error, 'Unable to load verification history');
          sendJson(res, mapped.status, { error: mapped.message }, 'no-store');
          return;
        }

        const rows = (data ?? []) as Array<Record<string, unknown>>;
        const appIds = [...new Set(rows.map((r) => String(r.application_id)).filter(Boolean))];
        const actorIds = [...new Set(rows.map((r) => (r.actor_id ? String(r.actor_id) : '')).filter(Boolean))];

        const [appsRes, actorsRes] = await Promise.all([
          appIds.length > 0
            ? verified.client
                .from('doctor_applications')
                .select('id, full_name')
                .in('id', appIds)
            : Promise.resolve({ data: [] as Array<{ id: string; full_name: string }> }),
          actorIds.length > 0
            ? verified.client
                .from('profiles')
                .select('id, display_name, email')
                .in('id', actorIds)
            : Promise.resolve({ data: [] as Array<{ id: string; display_name: string; email: string }> }),
        ]);

        const appMap = new Map(
          ((appsRes.data ?? []) as Array<{ id: string; full_name: string }>).map((a) => [a.id, a.full_name])
        );
        const actorMap = new Map(
          ((actorsRes.data ?? []) as Array<{ id: string; display_name: string; email: string }>).map((p) => [
            p.id,
            p.display_name || p.email,
          ])
        );

        const enriched = rows.map((row) => ({
          ...row,
          applicant_name: appMap.get(String(row.application_id)) ?? null,
          actor_name: row.actor_id ? (actorMap.get(String(row.actor_id)) ?? null) : null,
        }));

        sendJson(
          res,
          200,
          { items: enriched, total: count ?? enriched.length, page, pageSize },
          'no-store'
        );
        return;
      }

      if (detailId) {
        if (!isValidUuid(detailId)) {
          sendJson(res, 400, { error: 'Invalid application identifier.' }, 'no-store');
          return;
        }

        const [appRes, docsRes, historyRes] = await Promise.all([
          verified.client
            .from('doctor_applications')
            .select('*')
            .eq('id', detailId)
            .maybeSingle(),
          verified.client
            .from('doctor_application_documents')
            .select('id, application_id, applicant_user_id, document_type, file_name, storage_path, mime_type, file_size_bytes, created_at')
            .eq('application_id', detailId)
            .order('created_at', { ascending: false }),
          verified.client
            .from('doctor_application_history')
            .select('id, application_id, previous_status, new_status, action_type, actor_id, notes, credentials_confirmed, created_at')
            .eq('application_id', detailId)
            .order('created_at', { ascending: false }),
        ]);

        if (appRes.error) {
          const mapped = formatDbError(appRes.error, 'Unable to load doctor application');
          sendJson(res, mapped.status, { error: mapped.message }, 'no-store');
          return;
        }

        if (!appRes.data) {
          sendJson(res, 404, { error: 'Doctor application not found.' }, 'no-store');
          return;
        }

        const docs = (docsRes.data ?? []) as Array<Record<string, unknown>>;
        const docsWithSignedUrls = await Promise.all(
          docs.map(async (doc) => {
            const path = typeof doc.storage_path === 'string' ? doc.storage_path : '';
            if (!path) return { ...doc, signed_url: null };
            const signed = await verified.client.storage
              .from(DOC_BUCKET)
              .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
            return {
              ...doc,
              signed_url: signed.error ? null : (signed.data?.signedUrl ?? null),
            };
          })
        );

        sendJson(
          res,
          200,
          {
            application: appRes.data,
            documents: docsWithSignedUrls,
            history: historyRes.data ?? [],
          },
          'no-store'
        );
        return;
      }

      // Paginated queue (does NOT bulk-load documents or signed URLs)
      const status = readQueryParam(req, 'status');
      const allowedStatuses = new Set([
        'pending',
        'under_review',
        'more_info_required',
        'approved',
        'rejected',
      ]);
      const page = Math.max(1, Number(readQueryParam(req, 'page') || 1) || 1);
      const pageSize = Math.min(50, Math.max(5, Number(readQueryParam(req, 'pageSize') || 12) || 12));
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = verified.client
        .from('doctor_applications')
        .select(
          'id, applicant_user_id, full_name, email, phone, specialization, registration_number, qualification, medical_institution, experience_years, experience_summary, status, admin_note, rejection_reason, credentials_confirmed, reviewed_by, reviewed_at, approved_by, approved_at, submitted_at, updated_at',
          { count: 'exact' }
        )
        .order('submitted_at', { ascending: false })
        .range(from, to);

      if (status && allowedStatuses.has(status)) {
        query = query.eq('status', status);
      }

      const { data, count, error } = await query;
      if (error) {
        const mapped = formatDbError(error, 'Unable to load doctor applications');
        sendJson(res, mapped.status, { error: mapped.message }, 'no-store');
        return;
      }

      sendJson(
        res,
        200,
        { items: data ?? [], total: count ?? 0, page, pageSize },
        'no-store'
      );
      return;
    } catch (err) {
      sendJson(
        res,
        500,
        {
          error:
            err instanceof Error
              ? `Unable to process doctor applications request: ${err.message}`
              : 'Unable to process doctor applications request.',
        },
        'no-store'
      );
      return;
    }
  }

  // POST: Admin review decision executed atomically via SECURITY DEFINER RPC
  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request body.' }, 'no-store');
    return;
  }

  const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
  if (!isValidUuid(applicationId)) {
    sendJson(res, 400, { error: 'Valid applicationId is required.' }, 'no-store');
    return;
  }

  const validation = validateAdminReviewPayload({
    action: typeof body.action === 'string' ? body.action : '',
    notes: typeof body.notes === 'string' ? body.notes : undefined,
    rejectionReason: typeof body.rejectionReason === 'string' ? body.rejectionReason : undefined,
    credentialsConfirmed: body.credentialsConfirmed === true,
  });

  if (!validation.valid || !validation.action) {
    sendJson(res, 400, { error: validation.error ?? 'Invalid review action.' }, 'no-store');
    return;
  }

  try {
    const { data, error } = await verified.client.rpc('review_doctor_application', {
      p_application_id: applicationId,
      p_action: validation.action,
      p_notes: validation.cleanNotes,
      p_rejection_reason: validation.cleanRejectionReason,
      p_credentials_confirmed: validation.credentialsConfirmed,
    });

    if (error) {
      sendJson(res, 400, { error: error.message || 'Review action could not be completed.' }, 'no-store');
      return;
    }

    sendJson(
      res,
      200,
      { ok: true, application: data, roleGranted: validation.grantsDoctorRole },
      'no-store'
    );
  } catch {
    sendJson(res, 500, { error: 'Unable to save review decision.' }, 'no-store');
  }
}
