import { PrismaClient, Role, UserStatus, CourseLevel, CourseStatus, TopicStatus, EnrollmentStatus, AuthProvider } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Clearing existing database records...');

  await prisma.lessonProgress.deleteMany({});
  await prisma.enrollment.deleteMany({});
  await prisma.topic.deleteMany({});
  await prisma.course.deleteMany({});
  await prisma.author.deleteMany({});
  await prisma.submissionAuditLog.deleteMany({});
  await prisma.submission.deleteMany({});
  await prisma.issue.deleteMany({});
  await prisma.journal.deleteMany({});
  await prisma.country.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('👤 Creating predefined users...');
  const salt = await bcrypt.genSalt(10);
  const defaultPassword = await bcrypt.hash('password123', salt);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@test.com',
      fullName: 'Boshqaruvchi Admin',
      password: defaultPassword,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  console.log('👤 Generating 50 random users...');
  const users: any[] = [];
  users.push(admin);

  const roles = [Role.USER, Role.USER, Role.USER, Role.ADMIN];
  const statuses = [UserStatus.ACTIVE, UserStatus.ACTIVE, UserStatus.ACTIVE, UserStatus.BLOCKED, UserStatus.PENDING];

  for (let i = 0; i < 50; i++) {
    const sex = faker.person.sexType();
    const firstName = faker.person.firstName(sex);
    const lastName = faker.person.lastName(sex);
    const fullName = `${firstName} ${lastName}`;
    const email = faker.internet.email({ firstName, lastName }).toLowerCase();

    const user = await prisma.user.create({
      data: {
        email,
        fullName,
        password: defaultPassword,
        role: faker.helpers.arrayElement(roles),
        status: faker.helpers.arrayElement(statuses),
        avatarUrl: faker.image.avatar(),
        provider: faker.helpers.arrayElement([AuthProvider.EMAIL, AuthProvider.GOOGLE]),
        lastLoginAt: faker.date.recent(),
      }
    });
    users.push(user);
  }

  console.log('📚 Generating 20 random courses...');
  const courses: any[] = [];
  const levels = [CourseLevel.BEGINNER, CourseLevel.INTERMEDIATE, CourseLevel.ADVANCED];
  const courseStatuses = [CourseStatus.PUBLISHED, CourseStatus.PUBLISHED, CourseStatus.DRAFT];

  for (let i = 0; i < 20; i++) {
    const title = faker.commerce.productName() + ' Masterclass';
    const slug = faker.helpers.slugify(title).toLowerCase() + `-${faker.string.alphanumeric(5)}`;
    
    const course = await prisma.course.create({
      data: {
        id: faker.string.uuid(),
        title,
        slug,
        description: faker.commerce.productDescription(),
        level: faker.helpers.arrayElement(levels),
        durationLabel: `${faker.number.int({ min: 2, max: 40 })} soat`,
        status: faker.helpers.arrayElement(courseStatuses),
        createdBy: admin.id,
        totalLessons: 0,
      }
    });
    courses.push(course);
  }

  console.log('📖 Generating topics for courses...');
  const topics: any[] = [];
  for (const course of courses) {
    const topicCount = faker.number.int({ min: 5, max: 10 });
    
    for (let j = 1; j <= topicCount; j++) {
      const topic = await prisma.topic.create({
        data: {
          courseId: course.id,
          lessonNumber: j,
          title: faker.company.catchPhrase(),
          videoId: 'dQw4w9WgXcQ',
          durationLabel: `${faker.number.int({ min: 5, max: 30 })} daqiqa`,
          status: faker.helpers.arrayElement([TopicStatus.PUBLISHED, TopicStatus.PUBLISHED, TopicStatus.DRAFT]),
          contentMarkdown: `## ${faker.lorem.sentence()}\n\n${faker.lorem.paragraphs(2)}`
        }
      });
      topics.push(topic);
    }
    
    await prisma.course.update({
      where: { id: course.id },
      data: { totalLessons: topicCount }
    });
  }

  console.log('📈 Enrolling users in courses and generating progress...');
  const enrollmentStatuses = [EnrollmentStatus.ACTIVE, EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED];
  
  for (const user of users) {
    if (user.role === Role.ADMIN) continue;

    const numCourses = faker.number.int({ min: 1, max: 5 });
    const selectedCourses = faker.helpers.arrayElements(courses, numCourses);

    for (const course of selectedCourses) {
      const enrollment = await prisma.enrollment.create({
        data: {
          userId: user.id,
          courseId: course.id,
          status: faker.helpers.arrayElement(enrollmentStatuses),
        }
      });

      const courseTopics = topics.filter(t => t.courseId === course.id && t.status === TopicStatus.PUBLISHED);

      if (courseTopics.length > 0) {
        const completeCount = faker.number.int({ min: 0, max: courseTopics.length });
        const topicsToComplete = faker.helpers.arrayElements(courseTopics, completeCount);

        for (const topic of topicsToComplete) {
          await prisma.lessonProgress.create({
            data: {
              userId: user.id,
              topicId: topic.id,
              courseId: course.id,
              isCompleted: true,
            }
          });
        }
      }
    }
  }

  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
