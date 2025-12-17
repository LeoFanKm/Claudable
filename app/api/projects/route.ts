/**
 * Projects API Routes
 * GET /api/projects - Get all projects
 * POST /api/projects - Create new project
 */

import { NextRequest } from 'next/server';
import { getAllProjects, createProject } from '@/lib/services/project';
import type { CreateProjectInput } from '@/types/backend';
import { serializeProjects, serializeProject } from '@/lib/serializers/project';
import { getDefaultModelForCli, normalizeModelId } from '@/lib/constants/cliModels';
import { createSuccessResponse, createErrorResponse, handleApiError } from '@/lib/utils/api-response';

/**
 * GET /api/projects
 * Get all projects list
 */
export async function GET() {
  try {
    const projects = await getAllProjects();
    return createSuccessResponse(serializeProjects(projects));
  } catch (error) {
    return handleApiError(error, 'API', 'Failed to fetch projects');
  }
}

/**
 * POST /api/projects
 * Create new project
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body with error handling
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch (parseError) {
      return createErrorResponse(
        'Invalid JSON in request body',
        'Please ensure the request body is valid JSON',
        400
      );
    }

    // Validate body is an object
    if (!body || typeof body !== 'object') {
      return createErrorResponse(
        'Invalid request body',
        'Request body must be a JSON object',
        400
      );
    }

    const preferredCli = String(body.preferredCli || body.preferred_cli || 'claude').toLowerCase();
    const requestedModel = body.selectedModel || body.selected_model;

    // Extract and validate required fields
    const projectId = typeof body.project_id === 'string' ? body.project_id.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!projectId) {
      return createErrorResponse(
        'project_id is required',
        'Please provide a valid project_id',
        400
      );
    }

    if (!name) {
      return createErrorResponse(
        'name is required',
        'Please provide a project name',
        400
      );
    }

    // Validate project_id format (alphanumeric, hyphens, underscores only)
    if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) {
      return createErrorResponse(
        'Invalid project_id format',
        'project_id can only contain letters, numbers, hyphens, and underscores',
        400
      );
    }

    const initialPrompt = typeof body.initialPrompt === 'string' ? body.initialPrompt :
                          typeof body.initial_prompt === 'string' ? body.initial_prompt : '';
    const modelToNormalize = typeof requestedModel === 'string' ? requestedModel : getDefaultModelForCli(preferredCli);

    const input: CreateProjectInput = {
      project_id: projectId,
      name,
      initialPrompt,
      preferredCli,
      selectedModel: normalizeModelId(preferredCli, modelToNormalize),
      description: typeof body.description === 'string' ? body.description : undefined,
    };

    const project = await createProject(input);
    return createSuccessResponse(serializeProject(project), 201);
  } catch (error) {
    // Handle specific database errors
    if (error instanceof Error) {
      if (error.message.includes('Unique constraint') || error.message.includes('already exists')) {
        return createErrorResponse(
          'Project already exists',
          'A project with this ID already exists. Please use a different project_id.',
          409
        );
      }
      if (error.message.includes('ENOENT') || error.message.includes('EACCES')) {
        return createErrorResponse(
          'Failed to create project directory',
          'Unable to create project directory. Please check file system permissions.',
          500
        );
      }
    }
    return handleApiError(error, 'API', 'Failed to create project');
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
