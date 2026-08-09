import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database with realistic restaurant data...');

  // --- Create admin user ---
  const hashedPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@restaurant.com' },
    update: {},
    create: {
      email: 'admin@restaurant.com',
      password: hashedPassword,
      name: 'Restaurant Admin',
      role: Role.ADMIN,
    },
  });
  console.log(`✅ Admin user created: ${admin.email}`);

  // --- Create categories ---
  const categoriesData = [
    {
      id: 'cat-pakistani',
      name: 'Pakistani Specialties',
      nameUrdu: 'پاکستانی خاص ڈشز',
      description: 'Aromatic biryani, karahi, and traditional curry dishes',
      sortOrder: 1,
    },
    {
      id: 'cat-bbq',
      name: 'BBQ & Tikka',
      nameUrdu: 'بی بی کیو اور ٹکہ',
      description: 'Smoky charcoal grilled kebabs, tikka, and boti',
      sortOrder: 2,
    },
    {
      id: 'cat-burgers',
      name: 'Burgers & Fast Food',
      nameUrdu: 'برگر اور فاسٹ فوڈ',
      description: 'Crispy zinger burgers, club sandwiches, and fries',
      sortOrder: 3,
    },
    {
      id: 'cat-beverages',
      name: 'Beverages & Drinks',
      nameUrdu: 'مشروبات',
      description: 'Doodh patti chai, chilled lassi, and refreshing soft drinks',
      sortOrder: 4,
    },
    {
      id: 'cat-desserts',
      name: 'Desserts & Sweets',
      nameUrdu: 'میٹھے',
      description: 'Traditional Pakistani desserts, gulab jamun, and falooda',
      sortOrder: 5,
    },
  ];

  for (const cat of categoriesData) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: cat,
      create: cat,
    });
  }
  console.log(`✅ ${categoriesData.length} categories created`);

  // --- Create menu items ---
  const menuItemsData = [
    // Pakistani Specialties
    {
      id: 'item-chicken-biryani',
      name: 'Chicken Biryani',
      nameUrdu: 'چکن بریانی',
      description: 'Aromatic basmati rice cooked with tender spiced chicken pieces',
      price: 350,
      isAvailable: true,
      categoryId: 'cat-pakistani',
      imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500',
    },
    {
      id: 'item-mutton-biryani',
      name: 'Mutton Biryani',
      nameUrdu: 'مٹن بریانی',
      description: 'Premium basmati rice with succulent mutton pieces and authentic spices',
      price: 550,
      isAvailable: true,
      categoryId: 'cat-pakistani',
      imageUrl: 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=500',
    },
    {
      id: 'item-chicken-karahi',
      name: 'Chicken Karahi (Half)',
      nameUrdu: 'چکن کڑاہی',
      description: 'Fresh wok-cooked chicken with tomatoes, green chillies, and ginger',
      price: 850,
      isAvailable: true,
      categoryId: 'cat-pakistani',
      imageUrl: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=500',
    },
    {
      id: 'item-beef-karahi',
      name: 'Special Beef Karahi',
      nameUrdu: 'خاص بیف کڑاہی',
      description: 'Slow-cooked tender beef karahi with rich gravy',
      price: 1100,
      isAvailable: false, // Intentionally unavailable for testing
      categoryId: 'cat-pakistani',
      imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500',
    },
    // BBQ & Tikka
    {
      id: 'item-chicken-tikka',
      name: 'Chicken Tikka (Leg/Breast)',
      nameUrdu: 'چکن ٹکہ',
      description: 'Charcoal grilled marinated quarter chicken piece',
      price: 380,
      isAvailable: true,
      categoryId: 'cat-bbq',
      imageUrl: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=500',
    },
    {
      id: 'item-seekh-kebab',
      name: 'Beef Seekh Kebab (4 pcs)',
      nameUrdu: 'بیف سیخ کباب',
      description: 'Minced beef kebabs seasoned with traditional spices and herbs',
      price: 420,
      isAvailable: true,
      categoryId: 'cat-bbq',
      imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=500',
    },
    {
      id: 'item-malai-boti',
      name: 'Chicken Malai Boti (10 pcs)',
      nameUrdu: 'ملائی بوٹی',
      description: 'Melt-in-mouth creamy marinated chicken cubes grilled over coals',
      price: 490,
      isAvailable: true,
      categoryId: 'cat-bbq',
      imageUrl: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=500',
    },
    // Burgers & Fast Food
    {
      id: 'item-zinger-burger',
      name: 'Crispy Zinger Burger',
      nameUrdu: 'کرسپی زنگر برگر',
      description: 'Crispy fried chicken thigh fillet with mayo and fresh lettuce',
      price: 450,
      isAvailable: true,
      categoryId: 'cat-burgers',
      imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
    },
    {
      id: 'item-club-sandwich',
      name: 'Special Club Sandwich',
      nameUrdu: 'کلب سینڈوچ',
      description: 'Triple-decker sandwich with chicken, egg, cheese, and fresh veggies',
      price: 400,
      isAvailable: true,
      categoryId: 'cat-burgers',
      imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=500',
    },
    // Beverages & Drinks
    {
      id: 'item-chai',
      name: 'Doodh Patti Chai',
      nameUrdu: 'دودھ پتی چائے',
      description: 'Strong, aromatic Pakistani milk tea brewed to perfection',
      price: 90,
      isAvailable: true,
      categoryId: 'cat-beverages',
      imageUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500',
    },
    {
      id: 'item-sweet-lassi',
      name: 'Sweet Yogurt Lassi',
      nameUrdu: 'میٹھی لسی',
      description: 'Traditional rich yogurt drink served chilled',
      price: 150,
      isAvailable: true,
      categoryId: 'cat-beverages',
      imageUrl: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=500',
    },
    {
      id: 'item-mango-lassi',
      name: 'Mango Lassi',
      nameUrdu: 'مینگو لسی',
      description: 'Creamy mango yogurt smoothie (Seasonal)',
      price: 200,
      isAvailable: false, // Intentionally unavailable for testing
      categoryId: 'cat-beverages',
      imageUrl: 'https://images.unsplash.com/photo-1546173159-315724a31696?w=500',
    },
    {
      id: 'item-soft-drink',
      name: 'Cold Drink (500ml)',
      nameUrdu: 'کولڈ ڈرنک',
      description: 'Chilled Pepsi / Seven Up / Mirinda bottle',
      price: 100,
      isAvailable: true,
      categoryId: 'cat-beverages',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500',
    },
    // Desserts & Sweets
    {
      id: 'item-gulab-jamun',
      name: 'Warm Gulab Jamun (4 pcs)',
      nameUrdu: 'گلاب جامن',
      description: 'Soft milk dumplings soaked in warm cardamom sugar syrup',
      price: 180,
      isAvailable: true,
      categoryId: 'cat-desserts',
      imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500',
    },
    {
      id: 'item-falooda',
      name: 'Special Royal Falooda',
      nameUrdu: 'رائل فالودہ',
      description: 'Kulfa ice cream, vermicelli, basil seeds, and rose syrup',
      price: 280,
      isAvailable: true,
      categoryId: 'cat-desserts',
      imageUrl: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500',
    },
  ];

  for (const item of menuItemsData) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: item,
      create: item,
    });
  }
  console.log(`✅ ${menuItemsData.length} menu items created`);

  console.log('🎉 Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
