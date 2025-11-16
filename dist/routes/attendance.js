"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const auth_1 = require("../middleware/auth");
const prisma_1 = require("../lib/prisma");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const attendanceSchema = zod_1.z.object({
    date: zod_1.z.string().transform((str) => new Date(str)),
    studentIds: zod_1.z.array(zod_1.z.object({
        id: zod_1.z.string(),
        present: zod_1.z.boolean(),
    })),
    classId: zod_1.z.string(),
});
// Record attendance (Teachers only)
router.post('/', auth_1.auth, (0, auth_1.authorize)(client_1.Role.TEACHER), async (req, res) => {
    try {
        const data = attendanceSchema.parse(req.body);
        // Verify teacher owns the class
        const class_ = await prisma_1.prisma.class.findFirst({
            where: {
                id: data.classId,
                teacherId: req.user.id,
            },
        });
        if (!class_) {
            return res.status(404).json({ error: 'Class not found or unauthorized' });
        }
        // Create attendance records
        const attendance = await prisma_1.prisma.$transaction(data.studentIds.map((student) => prisma_1.prisma.attendance.create({
            data: {
                date: data.date,
                present: student.present,
                classId: data.classId,
                studentId: student.id,
            },
        })));
        res.status(201).json(attendance);
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Get attendance records (role-based access)
router.get('/', auth_1.auth, async (req, res) => {
    const { classId, studentId, startDate, endDate } = req.query;
    let whereClause = {
        classId: classId,
        date: {
            gte: startDate ? new Date(startDate) : undefined,
            lte: endDate ? new Date(endDate) : undefined,
        },
    };
    switch (req.user.role) {
        case client_1.Role.TEACHER:
            whereClause.class = {
                teacherId: req.user.id,
            };
            if (studentId) {
                whereClause.studentId = studentId;
            }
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
    const attendance = await prisma_1.prisma.attendance.findMany({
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
router.get('/statistics', auth_1.auth, (0, auth_1.authorize)(client_1.Role.TEACHER, client_1.Role.ADMIN), async (req, res) => {
    const { classId, startDate, endDate } = req.query;
    let whereClause = {
        classId: classId,
        date: {
            gte: startDate ? new Date(startDate) : undefined,
            lte: endDate ? new Date(endDate) : undefined,
        },
    };
    if (req.user.role === client_1.Role.TEACHER) {
        whereClause.class = {
            teacherId: req.user.id,
        };
    }
    const attendance = await prisma_1.prisma.attendance.findMany({
        where: whereClause,
        include: {
            student: true,
        },
    });
    const studentStats = attendance.reduce((acc, curr) => {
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
    const statistics = Object.values(studentStats).map((stat) => ({
        student: stat.student,
        totalDays: stat.totalDays,
        presentDays: stat.presentDays,
        attendanceRate: (stat.presentDays / stat.totalDays) * 100,
    }));
    res.json(statistics);
});
exports.default = router;
