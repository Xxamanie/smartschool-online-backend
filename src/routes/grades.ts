import { Router } from 'express';
import { z } from 'zod';
import { auth, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

const router = Router();

const gradeSchema = z.object({
  value: z.number().min(0).max(100),
  subject: z.string(),
  studentId: z.string(),
  termId: z.string(),
});

// Add grade (Teachers only)
router.post('/', auth, authorize(Role.TEACHER), async (req: AuthRequest, res) => {
  try {
    const data = gradeSchema.parse(req.body);

    // Verify student is in teacher's class
    const hasStudent = await prisma.class.findFirst({
      where: {
        teacherId: req.user!.id,
        students: {
          some: { id: data.studentId },
        },
      },
    });

    if (!hasStudent) {
      return res.status(403).json({ error: 'Not authorized to grade this student' });
    }

    const grade = await prisma.grade.create({
      data,
      include: {
        student: true,
        term: true,
      },
    });

    res.status(201).json(grade);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Get grades (role-based access)
router.get('/', auth, async (req: AuthRequest, res) => {
  const { studentId, termId, subject } = req.query;

  let whereClause: any = {
    subject: subject as string | undefined,
    termId: termId as string | undefined,
  };

  switch (req.user!.role) {
    case Role.TEACHER:
      whereClause.student = {
        studentClass: {
          some: {
            teacherId: req.user!.id,
          },
        },
      };
      break;
    case Role.STUDENT:
      whereClause.studentId = req.user!.id;
      break;
    case Role.PARENT:
      const children = await prisma.student.findMany({
        where: { parentId: req.user!.id },
        select: { userId: true },
      });
      whereClause.studentId = { in: children.map((child) => child.userId) };
      break;
    case Role.ADMIN:
      if (studentId) {
        whereClause.studentId = studentId;
      }
      break;
  }

  const grades = await prisma.grade.findMany({
    where: whereClause,
    include: {
      student: true,
      term: true,
    },
    orderBy: [
      { term: { startDate: 'desc' } },
      { subject: 'asc' },
    ],
  });

  res.json(grades);
});

// Get grade statistics
router.get('/statistics', auth, async (req: AuthRequest, res) => {
  const { termId, subject } = req.query;

  let whereClause: any = {
    termId: termId as string | undefined,
    subject: subject as string | undefined,
  };

  if (req.user!.role === Role.TEACHER) {
    whereClause.student = {
      studentClass: {
        some: {
          teacherId: req.user!.id,
        },
      },
    };
  }

  const grades = await prisma.grade.findMany({
    where: whereClause,
    select: {
      value: true,
    },
  });

  const values = grades.map((g) => g.value);
  const average = values.reduce((a, b) => a + b, 0) / values.length;
  const sorted = values.sort((a, b) => a - b);
  const median = sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

  res.json({
    count: values.length,
    average,
    median,
    highest: Math.max(...values),
    lowest: Math.min(...values),
  });
});

export default router;