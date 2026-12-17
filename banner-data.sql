--
-- PostgreSQL database dump
--

\restrict IXZj647v8vxSXWAsGLDV4zR7grlA6bHZmqlQpHkeZQZkjXxKv3BKfNf3ZEK06KA

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: banners; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.banners (id, title, subtitle, "desktopImageUrl", "mobileImageUrl", "targetUrl", placement, "sortOrder", "startsAt", "endsAt", "isActive", "createdAt", "updatedAt") VALUES ('cmxhapre10032ekr85po6y8bj', 'Newborn Care Bundle Deal', 'Save extra on starter kits', '/images/promo-banner-1.svg', NULL, '/categories/baby-care', 'PROMO', 1, NULL, NULL, true, '2026-12-10 08:29:10.249', '2026-12-10 08:29:10.249');
INSERT INTO public.banners (id, title, subtitle, "desktopImageUrl", "mobileImageUrl", "targetUrl", placement, "sortOrder", "startsAt", "endsAt", "isActive", "createdAt", "updatedAt") VALUES ('cmxhapre10033ekr8ms7xg28g', 'Inside Dhaka Express Delivery', 'Get essentials delivered fast', '/images/promo-banner-2.svg', NULL, '/products', 'PROMO', 2, NULL, NULL, true, '2026-12-10 08:29:10.249', '2026-12-10 08:29:10.249');
INSERT INTO public.banners (id, title, subtitle, "desktopImageUrl", "mobileImageUrl", "targetUrl", placement, "sortOrder", "startsAt", "endsAt", "isActive", "createdAt", "updatedAt") VALUES ('cmxh5a1je002oekv46eivomc4', 'Mega Baby Care & Diaper Savings', 'Up to 35% off on trusted daily essentials', '/api/uploads/banners/1796992520289-05df265687fc.webp', '/api/uploads/banners/1797056330441-1ae2b794960f.png', '/products', 'HERO', 1, NULL, NULL, true, '2026-12-10 05:56:58.826', '2026-12-12 06:18:52.44');
INSERT INTO public.banners (id, title, subtitle, "desktopImageUrl", "mobileImageUrl", "targetUrl", placement, "sortOrder", "startsAt", "endsAt", "isActive", "createdAt", "updatedAt") VALUES ('cmxhapre10031ekr89a14pwoo', 'Free Delivery & Combo Savings', 'Bundle diapers & wipes for extra family savings', '/api/uploads/banners/1797274978909-bd7fedc5f80c.webp', '/api/uploads/banners/1797278115875-b956e3d950e1.png', '/products', 'HERO', 2, NULL, NULL, true, '2026-12-10 08:29:10.249', '2026-12-14 19:55:19.634');


--
-- PostgreSQL database dump complete
--

\unrestrict IXZj647v8vxSXWAsGLDV4zR7grlA6bHZmqlQpHkeZQZkjXxKv3BKfNf3ZEK06KA

