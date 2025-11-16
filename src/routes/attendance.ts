import { Router } from 'express';
import { z } from 'zod';
import { auth, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

const router = Router();

const attendanceSchema = z.object({
  date: z.string().transform((str) => new Date(str)),
  studentIds: z.array(z.object({
    id: z.string(),
    present: z.boolean(),
  })),
  classId: z.string(),
});

// Record attendance (Teachers only)
router.post('/', auth, authorize(Role.TEACHER), async (req: AuthRequest, res) => {
  try {
    const data = attendanceSchema.parse(req.body);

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

    // Create attendance records
    const attendance = await prisma.$transaction(
      data.studentIds.map((student) =>
        prisma.attendance.create({
          data: {
            date: data.date,
            present: student.present,
            classId: data.classId,
            studentId: student.id,
          },
        })
      )
    );

    res.status(201).json(attendance);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Get attendance records (role-based access)
router.get('/', auth, async (req: AuthRequest, res) => {
  const { classId, studentId, startDate, endDate } = req.query;

  let whereClause: any = {
    classId: classId as string | undefined,
    date: {
      gte: startDate ? new Date(startDate as string) : undefined,
      lte: endDate ? new Date(endDate as string) : undefined,
    },
  };

  switch (req.user!.role) {
    case Role.TEACHER:
      whereClause.class = {
        teacherId: req.user!.id,
      };
      if (studentId) {
        whereClause.studentId = studentId;
      }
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

  const attendance = await prisma.attendance.findMany({
    where: whereClause,
    include: {
      student: true,
      class: true,
    },
    orderBy: { date: 'desc' },
  });

  res.json(attendance);
});

// Get attendance statistics
router.get('/statistics', auth, authorize(Role.TEACHER, Role.ADMIN), async (req: AuthRequest, res) => {
  const { classId, startDate, endDate } = req.query;

  let whereClause: any = {
    classId: classId as string | undefined,
    date: {
      gte: startDate ? new Date(startDate as string) : undefined,
      lte: endDate ? new Date(endDate as string) : undefined,
    },
  };

  if (req.user!.role === Role.TEACHER) {
    whereClause.class = {
      teacherId: req.user!.id,
    };
  }

  const attendance = await prisma.attendance.findMany({
    where: whereClause,
    include: {
      student: true,
    },
  });

  const studentStats = attendance.reduce((acc: any, curr) => {
    if (!acc[curr.studentId]) {
      acc[curr.studentId] = {
        student: curr.student,
        totalDays: 0,
        presentDays: 0,
      };
    }
    acc[curr.studentId].totalDays++;
    if (curr.present) {
      acc[curr.studentId].presentDays++;
    }
    return acc;
  }, {});

  const statistics = Object.values(studentStats).map((stat: any) => ({
    student: stat.student,
    totalDays: stat.totalDays,
    presentDays: stat.presentDays,
    attendanceRate: (stat.presentDays / stat.totalDays) * 100,
  }));

  res.json(statistics);
});

export default router;