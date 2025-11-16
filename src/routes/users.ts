import { Router } from 'express';
import { z } from 'zod';
import { auth, authorize, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

const router = Router();

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
});

// Get current user profile
router.get('/me', auth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: {
      profile: true,
      teacherClass: req.user!.role === 'TEACHER',
      studentClass: req.user!.role === 'STUDENT',
      parentOf: req.user!.role === 'PARENT',
    },
  });

  res.json(user);
});

// Update current user profile
router.put('/me', auth, async (req: AuthRequest, res) => {
  try {
    const data = updateUserSchema.parse(req.body);

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        name: data.name,
        email: data.email,
        profile: {
          upsert: {
            create: {
              phoneNumber: data.phoneNumber,
              address: data.address,
            },
            update: {
              phoneNumber: data.phoneNumber,
              address: data.address,
            },
          },
        },
      },
      include: { profile: true },
    });

    res.json(user);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    throw error;
  }
});

// Admin only routes
// Get all users (with filtering)
router.get('/', auth, authorize(Role.ADMIN), async (req, res) => {
  const { role, search } = req.query;

  const users = await prisma.user.findMany({
    where: {
      role: role as Role | undefined,
      OR: search
        ? [
            { name: { contains: search as string, mode: 'insensitive' } },
            { email: { contains: search as string, mode: 'insensitive' } },
          ]
        : undefined,
    },
    include: {
      profile: true,
    },
  });

  res.json(users);
});

// Get specific user by ID
router.get('/:id', auth, authorize(Role.ADMIN), async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: {
      profile: true,
      teacherClass: true,
      studentClass: true,
      parentOf: true,
    },
  });

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json(user);
});

// Delete user
router.delete('/:id', auth, authorize(Role.ADMIN), async (req, res) => {
 try {
  // your main logic here
} catch (error: any) {  // add : any to silence the unknown error
  if (error.code === 'P2025') {
    res.status(404).json({ message: "User not found" });
  } else {
    res.status(500).json({ message: "Server error", error: error.message });
  }
}

});

export default router;