"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const auth_1 = require("../middleware/auth");
const prisma_1 = require("../lib/prisma");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const classSchema = zod_1.z.object({
    name: zod_1.z.string().min(2),
    subject: zod_1.z.string().min(2),
    description: zod_1.z.string().optional(),
    studentIds: zod_1.z.array(zod_1.z.string()).optional(),
});
// Create a new class (Teachers and Admins only)
router.post('/', auth_1.auth, (0, auth_1.authorize)(client_1.Role.TEACHER, client_1.Role.ADMIN), async (req, res) => {
    try {
        const data = classSchema.parse(req.body);
        const class_ = await prisma_1.prisma.class.create({
            data: {
                name: data.name,
                subject: data.subject,
                description: data.description,
                teacherId: req.user.id,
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
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Get all classes (with filtering)
router.get('/', auth_1.auth, async (req, res) => {
    const { subject } = req.query;
    const classes = await prisma_1.prisma.class.findMany({
        where: {
            OR: [
                { teacherId: req.user.id },
                { students: { some: { id: req.user.id } } },
            ],
            subject: subject,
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
router.get('/:id', auth_1.auth, async (req, res) => {
    const class_ = await prisma_1.prisma.class.findFirst({
        where: {
            id: req.params.id,
            OR: [
                { teacherId: req.user.id },
                { students: { some: { id: req.user.id } } },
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
router.put('/:id', auth_1.auth, async (req, res) => {
    try {
        const data = classSchema.parse(req.body);
        const class_ = await prisma_1.prisma.class.findFirst({
            where: {
                id: req.params.id,
                teacherId: req.user.id,
            },
        });
        if (!class_) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const updatedClass = await prisma_1.prisma.class.update({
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
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Delete class
router.delete('/:id', auth_1.auth, async (req, res) => {
    const class_ = await prisma_1.prisma.class.findFirst({
        where: {
            id: req.params.id,
            teacherId: req.user.id,
        },
    });
    if (!class_) {
        return res.status(404).json({ error: 'Class not found' });
    }
    await prisma_1.prisma.class.delete({
        where: { id: req.params.id },
    });
    res.status(204).send();
});
exports.default = router;
