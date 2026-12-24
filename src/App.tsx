import React, { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { NoticeStack } from './components/NoticeStack';
import { StudioProvider, useStudio } from './context/StudioContext';
import { HomePage } from './pages/HomePage';
import { ReadPage } from './pages/ReadPage';
import { MagazinesPage } from './pages/MagazinesPage';
import { SubmitPage } from './pages/SubmitPage';
import { AboutPage } from './pages/AboutPage';
import { StudioPage } from './pages/StudioPage';
import { PromptsPage } from './pages/PromptsPage';
import { MySubmissionsPage } from './pages/MySubmissionsPage';
import { AdminPage } from './pages/AdminPage';
import { SignedOutPage } from './pages/SignedOutPage';
import { UNCLASSROOM_POSTS } from './data/unclassroomContent';
import { trackEvent } from './lib/analytics';
import type { AppRoute, StudioToolId } from './types/studio';

interface ParsedRoute {
  route: AppRoute;
  tool: StudioToolId;
  postSlug: string | null;
}

function parseHash(): ParsedRoute & { scrollToJar?: boolean } {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash) return { route: 'home', tool: 'stance', postSlug: null };
  if (hash === 'question-jar') {
    return { route: 'home', tool: 'stance', postSlug: null, scrollToJar: true };
  }
  const [segment, sub] = hash.split('/');
  if (segment === 'read') {
    return { route: 'read', tool: 'stance', postSlug: sub || null };
  }
  if (segment === 'magazines') return { route: 'magazines', tool: 'stance', postSlug: null };
  if (segment === 'submit') return { route: 'submit', tool: 'stance', postSlug: null };
  if (segment === 'about') return { route: 'about', tool: 'stance', postSlug: null };
  if (segment === 'prompts') return { route: 'prompts', tool: 'prompts', postSlug: null };
  if (segment === 'my-submissions') {
    return { route: 'my-submissions', tool: 'stance', postSlug: null };
  }
  if (segment === 'admin' || segment === 'moderation') {
    return { route: 'admin', tool: 'stance', postSlug: null };
  }
  if (segment === 'studio') {
    if (sub === 'jar') {
      return { route: 'home', tool: 'stance', postSlug: null, scrollToJar: true };
    }
    const valid: StudioToolId[] = ['stance', 'booth', 'prompts'];
    const tool = valid.includes(sub as StudioToolId) ? (sub as StudioToolId) : 'stance';
    return { route: 'studio', tool, postSlug: null };
  }
  return { route: 'home', tool: 'stance', postSlug: null };
}

function AppShell() {
  const { isStaff, hasSubmissions, signIn, user } = useStudio();
  const initial = parseHash();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [tool, setTool] = useState<StudioToolId>(initial.tool);
  const [postSlug, setPostSlug] = useState<string | null>(initial.postSlug);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    if (user && signedOut) {
      setSignedOut(false);
    }
  }, [user, signedOut]);

  const scrollToJarSection = useCallback(() => {
    window.setTimeout(() => {
      document.getElementById('question-jar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  useEffect(() => {
    if (initial.scrollToJar) {
      scrollToJarSection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setSignedOut(false);
      setRoute(next.route);
      setTool(next.tool);
      setPostSlug(next.postSlug);
      if (next.scrollToJar) scrollToJarSection();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [scrollToJarSection]);

  useEffect(() => {
    trackEvent('visit', 'site');
  }, []);

  useEffect(() => {
    if (route === 'magazines') {
      trackEvent('magazine_view', 'issue-1');
    } else if (route === 'read' && postSlug) {
      trackEvent('article_read', postSlug);
    }
  }, [route, postSlug]);

  useEffect(() => {
    const titles: Record<AppRoute, string> = {
      home: 'Unclassroom | Home',
      read: 'Unclassroom | Read',
      magazines: 'Unclassroom | Magazines',
      submit: 'Unclassroom | Submit',
      about: 'Unclassroom | About Us',
      studio: 'Unclassroom | Interactive Studio',
      prompts: 'Unclassroom | Prompt Bank',
      'my-submissions': hasSubmissions ? 'Unclassroom | My Submissions' : 'Unclassroom | Home',
      admin: isStaff ? 'Unclassroom | Moderation' : 'Unclassroom | Home',
    };
    document.title = signedOut ? 'Unclassroom | Signed Out' : titles[route];
  }, [route, isStaff, hasSubmissions, signedOut]);

  const goToHomeJar = useCallback(() => {
    setRoute('home');
    setPostSlug(null);
    window.location.hash = '#/question-jar';
    scrollToJarSection();
  }, [scrollToJarSection]);

  const navigate = useCallback(
    (nextRoute: AppRoute, nextTool?: StudioToolId) => {
      setSignedOut(false);
      if (nextRoute === 'studio' && nextTool === 'jar') {
        goToHomeJar();
        return;
      }
      const chosenTool = nextTool ?? 'stance';
      setRoute(nextRoute);
      setPostSlug(null);
      if (nextRoute === 'studio') {
        setTool(chosenTool);
        window.location.hash = `#/studio/${chosenTool}`;
      } else if (nextRoute === 'read') {
        window.location.hash = '#/read';
      } else if (nextRoute === 'magazines') {
        window.location.hash = '#/magazines';
      } else if (nextRoute === 'submit') {
        window.location.hash = '#/submit';
      } else if (nextRoute === 'about') {
        window.location.hash = '#/about';
      } else if (nextRoute === 'prompts') {
        window.location.hash = '#/prompts';
      } else if (nextRoute === 'my-submissions') {
        window.location.hash = '#/my-submissions';
      } else if (nextRoute === 'admin') {
        window.location.hash = '#/moderation';
      } else {
        window.location.hash = '#/';
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [goToHomeJar]
  );

  const openPost = useCallback((slug: string | null) => {
    setRoute('read');
    setPostSlug(slug);
    window.location.hash = slug ? `#/read/${slug}` : '#/read';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectTool = useCallback((nextTool: StudioToolId) => {
    setTool(nextTool);
    window.location.hash = `#/studio/${nextTool}`;
  }, []);

  const activePost = postSlug
    ? UNCLASSROOM_POSTS.find((p) => p.slug === postSlug) ?? null
    : null;

  const calloutText =
    route === 'read' && activePost
      ? activePost.issueBanner
      : route === 'home' || route === 'magazines' || route === 'studio' || route === 'prompts'
        ? 'SUBMISSIONS OPEN YEAR-ROUND · SUBMIT TODAY!'
        : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#fffff0] text-[#141414]">
      <Header
        route={
          signedOut ||
          (route === 'admin' && !isStaff) ||
          (route === 'my-submissions' && !hasSubmissions)
            ? 'home'
            : route
        }
        onNavigate={navigate}
        onSignedOut={() => {
          setSignedOut(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        calloutText={signedOut ? undefined : calloutText}
      />
      <div className="flex-1">
        <ErrorBoundary>
          {signedOut ? (
            <SignedOutPage
              onSignIn={async () => {
                const ok = await signIn();
                if (ok) {
                  setSignedOut(false);
                  navigate('home');
                }
                return ok;
              }}
              onGoHome={() => {
                setSignedOut(false);
                navigate('home');
              }}
            />
          ) : (
            <>
              {route === 'home' && <HomePage onNavigate={navigate} onOpenPost={openPost} />}
              {route === 'read' && <ReadPage activeSlug={postSlug} onSelectPost={openPost} />}
              {route === 'magazines' && <MagazinesPage onNavigate={navigate} />}
              {route === 'submit' && <SubmitPage onNavigate={navigate} />}
              {route === 'about' && <AboutPage />}
              {route === 'studio' && (
                <StudioPage
                  activeTool={tool}
                  onSelectTool={handleSelectTool}
                  onOpenJar={goToHomeJar}
                />
              )}
              {route === 'prompts' && (
                <PromptsPage onNavigate={navigate} onOpenJar={goToHomeJar} />
              )}
              {route === 'my-submissions' &&
                (hasSubmissions ? (
                  <MySubmissionsPage />
                ) : (
                  <HomePage onNavigate={navigate} onOpenPost={openPost} />
                ))}
              {route === 'admin' &&
                (isStaff ? (
                  <AdminPage />
                ) : (
                  <HomePage onNavigate={navigate} onOpenPost={openPost} />
                ))}
            </>
          )}
        </ErrorBoundary>
      </div>
      <Footer onNavigate={navigate} onOpenJar={goToHomeJar} />
      <NoticeStack />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <AppShell />
      </StudioProvider>
    </ErrorBoundary>
  );
}
