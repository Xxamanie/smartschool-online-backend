import { Router } from 'express';
import { z } from 'zod';
import { auth, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

const router = Router();

const assignmentSchema = z.object({
  title: z.string().min(2),
  description: z.string(),
  dueDate: z.string().transform((str) => new Date(str)),
  classId: z.string(),
});

const submissionSchema = z.object({
  content: z.string(),
});

const gradeSchema = z.object({
  grade: z.number().min(0).max(100),
  feedback: z.string().optional(),
});

// Create assignment (Teachers only)
router.post('/', auth, authorize(Role.TEACHER), async (req: AuthRequest, res) => {
  try {
    const data = assignmentSchema.parse(req.body);

    // Verify teacher owns the class
    const class_ = await prisma.class.findFirst({
      where: {
        id: data.classId,
        teacherId: req.user!.id,
      },
    });

    if (!class_) {
      return res.status(404).json({ error: 'Class not found or unauthorized' });
    }

    const assignment = await prisma.assignment.create({
      data: {
        title: data.title,
        description: data.description,
        dueDate: data.dueDate,
        classId: data.classId,
        teacherId: req.user!.id,
      },
      include: {
        class: true,
        teacher: true,
      },
    });

    res.status(201).json(assignment);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Get assignments (filtered by class and role)
router.get('/', auth, async (req: AuthRequest, res) => {
  const { classId } = req.query;

  const assignments = await prisma.assignment.findMany({
    where: {
      classId: classId as string | undefined,
      OR: [
        { teacherId: req.user!.id },
        {
          class: {
            students: {
              some: { id: req.user!.id },
            },
          },
        },
      ],
    },
    include: {
      class: true,
      submissions: req.user!.role === Role.TEACHER || req.user!.role === Role.STUDENT,
    },
  });

  res.json(assignments);
});

// Submit assignment (Students only)
router.post('/:id/submit', auth, authorize(Role.STUDENT), async (req: AuthRequest, res) => {
  try {
    const data = submissionSchema.parse(req.body);

    // Verify student is in the class
    const assignment = await prisma.assignment.findFirst({
      where: {
        id: req.params.id,
        class: {
          students: {
            some: { id: req.user!.id },
          },
        },
      },
    });

    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found or unauthorized' });
    }

    // Check if past due date
    if (new Date() > assignment.dueDate) {
      return res.status(400).json({ error: 'Assignment past due date' });
    }

    const submission = await prisma.submission.create({
      data: {
        content: data.content,
        assignmentId: req.params.id,
        studentId: req.user!.id,
      },
      include: {
        assignment: true,
        student: true,
      },
    });

    res.status(201).json(submission);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Grade submission (Teachers only)
router.post('/:id/submissions/:submissionId/grade', auth, authorize(Role.TEACHER), async (req: AuthRequest, res) => {
  try {
    const data = gradeSchema.parse(req.body);

    // Verify teacher owns the assignment
    const submission = await prisma.submission.findFirst({
      where: {
        id: req.params.submissionId,
        assignment: {
          id: req.params.id,
          teacherId: req.user!.id,
        },
      },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found or unauthorized' });
    }

    const gradedSubmission = await prisma.submission.update({
      where: { id: req.params.submissionId },
      data: {
        grade: data.grade,
        feedback: data.feedback,
      },
      include: {
        assignment: true,
        student: true,
      },
    });

    res.json(gradedSubmission);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

export default router;