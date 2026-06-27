import { PrismaClient } from '@prisma/client';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';

// 1. DATABASE & AUTH CONFIG
const prisma = (globalThis as any).prisma || new PrismaClient();
if (process.env.NODE_ENV !== 'production') (globalThis as any).prisma = prisma;

const SECRET_KEY = new TextEncoder().encode('super-secret-key-change-this-in-prod');

async function getUser() {
  const session = (await cookies()).get('session')?.value;
  if (!session) return null;
  try {
    const { payload } = await jwtVerify(session, SECRET_KEY, { algorithms: ['HS256'] });
    return payload;
  } catch {
    return null;
  }
}

// 2. BACKEND SERVER ACTIONS (RUNS ON THE SERVER)
async function handleAuth(formData: FormData) {
  'use server';
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const actionType = formData.get('actionType') as string;

  if (actionType === 'register') {
    const hashedPassword = await bcrypt.hash(password, 10);
    try {
      const user = await prisma.user.create({ data: { email, password: hashedPassword } });
      const session = await new SignJWT({ userId: user.id, email: user.email }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('2h').sign(SECRET_KEY);
      (await cookies()).set('session', session, { httpOnly: true, secure: true });
    } catch {
      redirect('/?error=User already exists');
    }
  } else {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) redirect('/?error=Invalid credentials');
    const session = await new SignJWT({ userId: user.id, email: user.email }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('2h').sign(SECRET_KEY);
    (await cookies()).set('session', session, { httpOnly: true, secure: true });
  }
  redirect('/');
}

async function handleLogout() {
  'use server';
  (await cookies()).delete('session');
  redirect('/');
}

async function createPost(formData: FormData) {
  'use server';
  const user = await getUser();
  if (!user) return;
  const title = formData.get('title') as string;
  const content = formData.get('content') as string;
  await prisma.post.create({ data: { title, content, authorId: user.userId as string } });
  revalidatePath('/');
}

async function deletePost(postId: string) {
  'use server';
  const user = await getUser();
  if (!user) return;
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (post && post.authorId === user.userId) {
    await prisma.post.delete({ where: { id: postId } });
    revalidatePath('/');
  }
}

// 3. FRONTEND UI (COMBINED INTERFACE)
export default async function CombinedBlogApp({ searchParams }: { searchParams: { error?: string } }) {
  const user = await getUser();
  const posts = await prisma.post.findMany({ include: { author: true }, orderBy: { createdAt: 'desc' } });
  const error = searchParams?.error;

  return (
    <div className="max-w-4xl mx-auto p-6 font-sans">
      <header className="flex justify-between items-center mb-8 border-b pb-4">
        <h1 className="text-3xl font-bold">Internship Blog</h1>
        {user ? (
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">Logged in as {user.email}</span>
            <form action={handleLogout}><button className="text-red-500 hover:underline">Logout</button></form>
          </div>
        ) : (
          <span className="text-sm text-gray-500">Sign in below to write a post</span>
        )}
      </header>

      {/* --- AUTH FORMS SECTION (Shows up only if logged out) --- */}
      {!user && (
        <div className="bg-white p-6 rounded-lg border shadow-sm mb-8 max-w-md mx-auto">
          <h2 className="text-xl font-bold mb-4 text-center">Login / Register</h2>
          {error && <p className="text-red-500 text-sm text-center mb-4">{error}</p>}
          <form action={handleAuth} className="space-y-4">
            <input name="email" type="email" placeholder="Email" required className="w-full p-2 border rounded" />
            <input name="password" type="password" placeholder="Password" required className="w-full p-2 border rounded" />
            <div className="flex gap-4">
              <button name="actionType" value="login" type="submit" className="flex-1 bg-blue-600 text-white p-2 rounded hover:bg-blue-700">Sign In</button>
              <button name="actionType" value="register" type="submit" className="flex-1 bg-gray-200 text-gray-800 p-2 rounded hover:bg-gray-300">Register</button>
            </div>
          </form>
        </div>
      )}

      {/* --- BLOG CREATION (Protected UI) --- */}
      {user && (
        <form action={createPost} className="mb-12 bg-gray-50 p-6 rounded-lg border">
          <h2 className="text-xl font-semibold mb-4">Write an Article</h2>
          <input name="title" placeholder="Post Title" required className="w-full p-2 mb-3 border rounded-md" />
          <textarea name="content" placeholder="Content..." rows={4} required className="w-full p-2 mb-3 border rounded-md" />
          <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700">Publish</button>
        </form>
      )}

      {/* --- BLOG FEED --- */}
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold border-b pb-2">Recent Articles</h2>
        {posts.length === 0 && <p className="text-gray-500">No posts yet.</p>}
        {posts.map((post: any) => (
          <article key={post.id} className="p-6 bg-white border rounded-lg shadow-sm flex justify-between items-start">
            <div className="flex-1">
              <h3 className="text-xl font-bold mb-1">{post.title}</h3>
              <p className="text-xs text-gray-400 mb-3">By {post.author.email} on {new Date(post.createdAt).toLocaleDateString()}</p>
              <p className="text-gray-700 whitespace-pre-wrap">{post.content}</p>
            </div>
            {user && user.userId === post.authorId && (
              <form action={deletePost.bind(null, post.id)}>
                <button type="submit" className="text-sm text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1 rounded ml-4">Delete</button>
              </form>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
