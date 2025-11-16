import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function seed() {
  try {
    // Clear existing data
    await prisma.grade.deleteMany();
    await prisma.submission.deleteMany();
    await prisma.assignment.deleteMany();
    await prisma.attendance.deleteMany();
    await prisma.class.deleteMany();
    await prisma.profile.deleteMany();
    await prisma.student.deleteMany();
    await prisma.user.deleteMany();
    await prisma.term.deleteMany();

    // Create terms
    const currentTerm = await prisma.term.create({
      data: {
        name: 'Fall 2025',
        startDate: new Date('2025-09-01'),
        endDate: new Date('2025-12-20'),
      },
    });

    // Create admin user
    const adminUser = await prisma.user.create({
      data: {
        email: 'admin@school.com',
        password: await bcrypt.hash('password123', 10),
        name: 'Admin User',
        role: "ADMIN",
        profile: {
          create: {
            phoneNumber: '123-456-7890',
            address: '123 Admin St',
          },
        },
      },
    });

    // Create teachers
    const teacher1 = await prisma.user.create({
      data: {
        email: 'teacher1@school.com',
        password: await bcrypt.hash('password123', 10),
        name: 'John Smith',
        role: "TEACHER",
        profile: {
          create: {
            phoneNumber: '123-456-7891',
            address: '456 Teacher Ave',
          },
        },
      },
    });

    // Create students
    const student1 = await prisma.user.create({
      data: {
        email: 'student1@school.com',
        password: await bcrypt.hash('password123', 10),
        name: 'Alice Johnson',
        role: "STUDENT",
        profile: {
          create: {
            phoneNumber: '123-456-7892',
            address: '789 Student Blvd',
            birthDate: new Date('2010-05-15'),
          },
        },
      },
    });

    const student2 = await prisma.user.create({
      data: {
        email: 'student2@school.com',
        password: await bcrypt.hash('password123', 10),
        name: 'Bob Wilson',
        role: "STUDENT",
        profile: {
          create: {
            phoneNumber: '123-456-7893',
            address: '101 Student Blvd',
            birthDate: new Date('2010-08-22'),
          },
        },
      },
    });

    // Create parent
    const parent1 = await prisma.user.create({
      data: {
        email: 'parent1@email.com',
        password: await bcrypt.hash('password123', 10),
        name: 'Mary Johnson',
        role: "PARENT",
        profile: {
          create: {
            phoneNumber: '123-456-7894',
            address: '789 Parent Rd',
          },
        },
      },
    });

    // Link student to parent
    await prisma.student.create({
      data: {
        userId: student1.id,
        parentId: parent1.id,
      },
    });

    // Create classes
    const mathClass = await prisma.class.create({
      data: {
        name: 'Mathematics 101',
        subject: 'Mathematics',
        description: 'Introduction to Algebra and Geometry',
        teacherId: teacher1.id,
        students: {
          connect: [{ id: student1.id }, { id: student2.id }],
        },
      },
    });

    // Create assignments
    const assignment1 = await prisma.assignment.create({
      data: {
        title: 'Algebra Basics',
        description: 'Complete exercises 1-10 from Chapter 1',
        dueDate: new Date('2025-09-15'),
        classId: mathClass.id,
        teacherId: teacher1.id,
      },
    });

    // Create submissions
    await prisma.submission.create({
      data: {
        content: 'My algebra homework submission',
        assignmentId: assignment1.id,
        studentId: student1.id,
        grade: 85,
        feedback: 'Good work, but show more steps in your solutions',
      },
    });

    // Create attendance records
    await prisma.attendance.create({
      data: {
        date: new Date('2025-09-01'),
        present: true,
        classId: mathClass.id,
        studentId: student1.id,
      },
    });

    // Create grades
    await prisma.grade.create({
      data: {
        value: 88,
        subject: 'Mathematics',
        studentId: student1.id,
        termId: currentTerm.id,
      },
    });

    console.log('Database seeded successfully');
  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seed();