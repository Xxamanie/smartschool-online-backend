"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const auth_1 = require("../middleware/auth");
const prisma_1 = require("../lib/prisma");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const assignmentSchema = zod_1.z.object({
    title: zod_1.z.string().min(2),
    description: zod_1.z.string(),
    dueDate: zod_1.z.string().transform((str) => new Date(str)),
    classId: zod_1.z.string(),
});
const submissionSchema = zod_1.z.object({
    content: zod_1.z.string(),
});
const gradeSchema = zod_1.z.object({
    grade: zod_1.z.number().min(0).max(100),
    feedback: zod_1.z.string().optional(),
});
// Create assignment (Teachers only)
router.post('/', auth_1.auth, (0, auth_1.authorize)(client_1.Role.TEACHER), async (req, res) => {
    try {
        const data = assignmentSchema.parse(req.body);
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
        const assignment = await prisma_1.prisma.assignment.create({
            data: {
                title: data.title,
                description: data.description,
                dueDate: data.dueDate,
                classId: data.classId,
                teacherId: req.user.id,
            },
            include: {
                class: true,
                teacher: true,
            },
        });
        res.status(201).json(assignment);
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Get assignments (filtered by class and role)
router.get('/', auth_1.auth, async (req, res) => {
    const { classId } = req.query;
    const assignments = await prisma_1.prisma.assignment.findMany({
        where: {
            classId: classId,
            OR: [
                { teacherId: req.user.id },
                {
                    class: {
                        students: {
                            some: { id: req.user.id },
                        },
                    },
                },
            ],
        },
        include: {
            class: true,
            submissions: req.user.role === client_1.Role.TEACHER || req.user.role === client_1.Role.STUDENT,
        },
    });
    res.json(assignments);
});
// Submit assignment (Students only)
router.post('/:id/submit', auth_1.auth, (0, auth_1.authorize)(client_1.Role.STUDENT), async (req, res) => {
    try {
        const data = submissionSchema.parse(req.body);
        // Verify student is in the class
        const assignment = await prisma_1.prisma.assignment.findFirst({
            where: {
                id: req.params.id,
                class: {
                    students: {
                        some: { id: req.user.id },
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
        const submission = await prisma_1.prisma.submission.create({
            data: {
                content: data.content,
                assignmentId: req.params.id,
                studentId: req.user.id,
            },
            include: {
                assignment: true,
                student: true,
            },
        });
        res.status(201).json(submission);
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
// Grade submission (Teachers only)
router.post('/:id/submissions/:submissionId/grade', auth_1.auth, (0, auth_1.authorize)(client_1.Role.TEACHER), async (req, res) => {
    try {
        const data = gradeSchema.parse(req.body);
        // Verify teacher owns the assignment
        const submission = await prisma_1.prisma.submission.findFirst({
            where: {
                id: req.params.submissionId,
                assignment: {
                    id: req.params.id,
                    teacherId: req.user.id,
                },
            },
        });
        if (!submission) {
            return res.status(404).json({ error: 'Submission not found or unauthorized' });
        }
        const gradedSubmission = await prisma_1.prisma.submission.update({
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
    }
    catch (error) {
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        throw error;
    }
});
exports.default = router;
