"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const auth_1 = require("../middleware/auth");
const prisma_1 = require("../lib/prisma");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const updateUserSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).optional(),
    email: zod_1.z.string().email().optional(),
    phoneNumber: zod_1.z.string().optional(),
    address: zod_1.z.string().optional(),
});
// Get current user profile
router.get('/me', auth_1.auth, async (req, res) => {
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: req.user.id },
        include: {
            profile: true,
            teacherClass: req.user.role === 'TEACHER',
            studentClass: req.user.role === 'STUDENT',
            parentOf: req.user.role === 'PARENT',
        },
    });
    res.json(user);
});
// Update current user profile
router.put('/me', auth_1.auth, async (req, res) => {
    try {
        const data = updateUserSchema.parse(req.body);
        const user = await prisma_1.prisma.user.update({
            where: { id: req.user.id },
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
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Admin only routes
// Get all users (with filtering)
router.get('/', auth_1.auth, (0, auth_1.authorize)(client_1.Role.ADMIN), async (req, res) => {
    const { role, search } = req.query;
    const users = await prisma_1.prisma.user.findMany({
        where: {
            role: role,
            OR: search
                ? [
                    { name: { contains: search, mode: 'insensitive' } },
                    { email: { contains: search, mode: 'insensitive' } },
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
router.get('/:id', auth_1.auth, (0, auth_1.authorize)(client_1.Role.ADMIN), async (req, res) => {
    const user = await prisma_1.prisma.user.findUnique({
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
router.delete('/:id', auth_1.auth, (0, auth_1.authorize)(client_1.Role.ADMIN), async (req, res) => {
    try {
        await prisma_1.prisma.user.delete({
            where: { id: req.params.id },
        });
        res.status(204).send();
    }
    catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'User not found' });
        }
        throw error;
    }
});
exports.default = router;
