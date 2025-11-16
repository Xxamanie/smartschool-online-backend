import { Router } from 'express';
import { z } from 'zod';
import { auth, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

const router = Router();

const classSchema = z.object({
  name: z.string().min(2),
  subject: z.string().min(2),
  description: z.string().optional(),
  studentIds: z.array(z.string()).optional(),
});

// Create a new class (Teachers and Admins only)
router.post('/', auth, authorize(Role.TEACHER, Role.ADMIN), async (req: AuthRequest, res) => {
  try {
    const data = classSchema.parse(req.body);

    const class_ = await prisma.class.create({
      data: {
        name: data.name,
        subject: data.subject,
        description: data.description,
        teacherId: req.user!.id,
        students: data.studentIds
          ? {
              connect: data.studentIds.map((id) => ({ id })),
            }
          : undefined,
      },
      include: {
        teacher: true,
        students: true,
      },
    });

    res.status(201).json(class_);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Get all classes (with filtering)
router.get('/', auth, async (req: AuthRequest, res) => {
  const { subject } = req.query;

  const classes = await prisma.class.findMany({
    where: {
      OR: [
        { teacherId: req.user!.id },
        { students: { some: { id: req.user!.id } } },
      ],
      subject: subject as string | undefined,
    },
    include: {
      teacher: true,
      students: true,
      assignments: {
        include: {
          submissions: true,
        },
      },
    },
  });

  res.json(classes);
});

// Get specific class
router.get('/:id', auth, async (req: AuthRequest, res) => {
  const class_ = await prisma.class.findFirst({
    where: {
      id: req.params.id,
      OR: [
        { teacherId: req.user!.id },
        { students: { some: { id: req.user!.id } } },
      ],
    },
    include: {
      teacher: true,
      students: true,
      assignments: {
        include: {
          submissions: true,
        },
      },
      attendance: true,
    },
  });

  if (!class_) {
    return res.status(404).json({ error: 'Class not found' });
  }

  res.json(class_);
});

// Update class
router.put('/:id', auth, async (req: AuthRequest, res) => {
  try {
    const data = classSchema.parse(req.body);

    const class_ = await prisma.class.findFirst({
      where: {
        id: req.params.id,
        teacherId: req.user!.id,
      },
    });

    if (!class_) {
      return res.status(404).json({ error: 'Class not found' });
    }

    const updatedClass = await prisma.class.update({
      where: { id: req.params.id },
      data: {
        name: data.name,
        subject: data.subject,
        description: data.description,
        students: data.studentIds
          ? {
              set: data.studentIds.map((id) => ({ id })),
            }
          : undefined,
      },
      include: {
        teacher: true,
        students: true,
      },
    });

    res.json(updatedClass);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Delete class
router.delete('/:id', auth, async (req: AuthRequest, res) => {
  const class_ = await prisma.class.findFirst({
    where: {
      id: req.params.id,
      teacherId: req.user!.id,
    },
  });

  if (!class_) {
    return res.status(404).json({ error: 'Class not found' });
  }

  await prisma.class.delete({
    where: { id: req.params.id },
  });

  res.status(204).send();
});

export default router;