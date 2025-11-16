"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const auth_1 = require("../middleware/auth");
const prisma_1 = require("../lib/prisma");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const gradeSchema = zod_1.z.object({
    value: zod_1.z.number().min(0).max(100),
    subject: zod_1.z.string(),
    studentId: zod_1.z.string(),
    termId: zod_1.z.string(),
});
// Add grade (Teachers only)
router.post('/', auth_1.auth, (0, auth_1.authorize)(client_1.Role.TEACHER), async (req, res) => {
    try {
        const data = gradeSchema.parse(req.body);
        // Verify student is in teacher's class
        const hasStudent = await prisma_1.prisma.class.findFirst({
            where: {
                teacherId: req.user.id,
                students: {
                    some: { id: data.studentId },
                },
            },
        });
        if (!hasStudent) {
            return res.status(403).json({ error: 'Not authorized to grade this student' });
        }
        const grade = await prisma_1.prisma.grade.create({
            data,
            include: {
                student: true,
                term: true,
            },
        });
        res.status(201).json(grade);
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Get grades (role-based access)
router.get('/', auth_1.auth, async (req, res) => {
    const { studentId, termId, subject } = req.query;
    let whereClause = {
        subject: subject,
        termId: termId,
    };
    switch (req.user.role) {
        case client_1.Role.TEACHER:
            whereClause.student = {
                studentClass: {
                    some: {
                        teacherId: req.user.id,
                    },
                },
            };
            break;
        case client_1.Role.STUDENT:
            whereClause.studentId = req.user.id;
            break;
        case client_1.Role.PARENT:
            const children = await prisma_1.prisma.student.findMany({
                where: { parentId: req.user.id },
                select: { userId: true },
            });
            whereClause.studentId = { in: children.map((child) => child.userId) };
            break;
        case client_1.Role.ADMIN:
            if (studentId) {
                whereClause.studentId = studentId;
            }
            break;
    }
    const grades = await prisma_1.prisma.grade.findMany({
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
router.get('/statistics', auth_1.auth, async (req, res) => {
    const { termId, subject } = req.query;
    let whereClause = {
        termId: termId,
        subject: subject,
    };
    if (req.user.role === client_1.Role.TEACHER) {
        whereClause.student = {
            studentClass: {
                some: {
                    teacherId: req.user.id,
                },
            },
        };
    }
    const grades = await prisma_1.prisma.grade.findMany({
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
exports.default = router;
