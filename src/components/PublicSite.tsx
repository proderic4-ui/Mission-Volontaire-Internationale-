import { useEffect, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  HandHelping,
  Heart,
  HeartHandshake,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Recycle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { Navbar } from './Navbar';
import { ImageWithFallback } from './ImageWithFallback';
import { CountrySelect } from './CountrySelect';
import { PhoneInputWithDialCode } from './PhoneInputWithDialCode';
import { formatFullPhoneNumber } from '../lib/countries';
import { submitContact, submitDonation, submitVolunteer } from '../lib/firebase';
import type { DonationCurrency, VolunteerDomain } from '../types/mission';

interface PublicSiteProps {
  onNavigateAdmin: () => void;
}

const DOMAINS: Array<{
  id: VolunteerDomain;
  index: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  alt: string;
}> = [
  {
    id: 'Santé',
    index: '01',
    title: 'Santé communautaire',
    subtitle: 'Cliniques mobiles · Prévention · Premiers secours',
    description:
      'Appui aux dispensaires ruraux, campagnes de dépistage, sensibilisation maternelle et acheminement de matériel médical de base.',
    image: '/src/assets/images/mission_health_clinic_1795813028192.jpg',
    alt: 'Volontaires médicaux et infirmières locales lors d’une consultation communautaire',
  },
  {
    id: 'Éducation',
    index: '02',
    title: 'Éducation & alphabétisation',
    subtitle: 'Soutien scolaire · Formation · Bibliothèques',
    description:
      'Accompagnement pédagogique des élèves, ateliers de lecture et remise en état des espaces d’apprentissage avec les enseignants locaux.',
    image: '/src/assets/images/mission_education_school_1795813028255.jpg',
    alt: 'Volontaire animant un atelier de lecture avec des élèves en classe',
  },
  {
    id: 'Environnement',
    index: '03',
    title: 'Environnement & reboisement',
    subtitle: 'Agroforesterie · Gestion des sols · Eau propre',
    description:
      'Plantation d’essences locales résilientes, protection des bassins versants et formation aux pratiques agricoles durables.',
    image: '/src/assets/images/mission_environment_trees_1795813028849.jpg',
    alt: 'Volontaires plantant de jeunes arbres indigènes sur une parcelle de reboisement',
  },
  {
    id: 'Construction',
    index: '04',
    title: 'Construction & infrastructures',
    subtitle: 'Écoles · Points d’eau solaires · Centres civiques',
    description:
      'Chantiers solidaires encadrés par des artisans locaux pour bâtir des salles de classe, latrines sanitaires et bornes d’eau potable.',
    image: '/src/assets/images/mission_construction_community_1795813029636.jpg',
    alt: 'Équipe mixte de volontaires et maçons construisant un centre communautaire solaire',
  },
];

const MAIN_MISSIONS = [
  {
    title: 'Former les jeunes',
    text: "Former les jeunes aux enjeux de l'environnement.",
    image: '/assets/aistudio/WhatsApp_Image_2026-11-28_at_00.01.52_b39b83c4.jpg',
    alt: "Jeunes volontaires plantant des arbres pour la protection de l'environnement",
    Icon: Leaf,
  },
  {
    title: 'Aider les enfants et les familles',
    text: 'Aider les enfants et les familles en difficulté.',
    image: '/assets/aistudio/WhatsApp_Image_2026-11-26_at_22.00.51_e350ba32.jpeg',
    alt: 'Distribution de fournitures aux enfants et familles accompagnés par MVI',
    Icon: Heart,
  },
  {
    title: 'Éduquer aux gestes écologiques',
    text: 'Éduquer les communautés aux gestes écologiques.',
    image: '/assets/aistudio/641518019_26100781742944676_729823509034681352_n_a0b84510.jpg',
    alt: 'Membres de la communauté participant au nettoyage écologique collectif',
    Icon: Recycle,
  },
  {
    title: 'Agir sur le terrain',
    text: 'Agir sur le terrain grâce aux bénévoles.',
    image: '/assets/aistudio/Team_Painting_a_Bright_New_Wall_f59741bd.png',
    alt: 'Équipe de bénévoles rénovant une salle de classe sur le terrain',
    Icon: HandHelping,
  },
];

export function PublicSite({ onNavigateAdmin }: PublicSiteProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    setIsMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const stepDelay = (desktopDelay: number) =>
    shouldReduceMotion ? 0 : isMobile ? desktopDelay * 0.35 : desktopDelay;

  const textRevealProps = (delay: number) => ({
    initial: shouldReduceMotion
      ? { opacity: 1, y: 0 }
      : { opacity: 0, y: isMobile ? 10 : 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.08 },
    transition: {
      duration: shouldReduceMotion ? 0 : isMobile ? 0.45 : 0.65,
      delay: stepDelay(delay),
      ease: 'easeOut' as const,
    },
  });

  // Volunteer form state
  const [volFullName, setVolFullName] = useState('');
  const [volEmail, setVolEmail] = useState('');
  const [volWhatsapp, setVolWhatsapp] = useState('');
  const [volCountry, setVolCountry] = useState('Togo');
  const [volCity, setVolCity] = useState('');
  const [volDomain, setVolDomain] = useState<VolunteerDomain>('Santé');
  const [volMessage, setVolMessage] = useState('');
  const [volStatus, setVolStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [volFeedback, setVolFeedback] = useState('');

  // Donation form state
  const [donName, setDonName] = useState('');
  const [donEmail, setDonEmail] = useState('');
  const [donWhatsapp, setDonWhatsapp] = useState('');
  const [donCountry, setDonCountry] = useState('Togo');
  const [donAmount, setDonAmount] = useState('');
  const [donCurrency, setDonCurrency] = useState<DonationCurrency>('FCFA');
  const [donMessage, setDonMessage] = useState('');
  const [donStatus, setDonStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [donFeedback, setDonFeedback] = useState('');

  // Contact form state
  const [conName, setConName] = useState('');
  const [conEmail, setConEmail] = useState('');
  const [conCountry, setConCountry] = useState('Togo');
  const [conWhatsapp, setConWhatsapp] = useState('');
  const [conSubject, setConSubject] = useState('');
  const [conMessage, setConMessage] = useState('');
  const [conStatus, setConStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [conFeedback, setConFeedback] = useState('');

  const handleSelectDomainAndScroll = (domain: VolunteerDomain) => {
    setVolDomain(domain);
    const el = document.getElementById('volontaire');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleVolunteerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fullPhone = formatFullPhoneNumber(volCountry, volWhatsapp);
    if (!volFullName.trim() || !volEmail.trim() || !volCountry.trim() || !fullPhone || !volCity.trim()) {
      setVolStatus('error');
      setVolFeedback('Veuillez renseigner tous les champs obligatoires.');
      return;
    }

    setVolStatus('submitting');
    setVolFeedback('');
    try {
      await submitVolunteer({
        fullName: volFullName,
        email: volEmail,
        whatsapp: fullPhone,
        country: volCountry,
        city: volCity,
        domain: volDomain,
        message: volMessage,
      });
      setVolStatus('success');
      setVolFeedback(
        'Votre candidature a bien été enregistrée. Notre équipe de coordination vous contactera via WhatsApp ou email sous 48 heures.'
      );
      setVolFullName('');
      setVolEmail('');
      setVolWhatsapp('');
      setVolCountry('Togo');
      setVolCity('');
      setVolMessage('');
    } catch {
      setVolStatus('error');
      setVolFeedback(
        "Impossible d'enregistrer votre candidature pour le moment. Vérifiez votre connexion et réessayez."
      );
    }
  };

  const handleDonationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fullPhone = formatFullPhoneNumber(donCountry, donWhatsapp);
    if (!donName.trim() || !donEmail.trim() || !donCountry.trim() || !fullPhone || !donAmount.trim()) {
      setDonStatus('error');
      setDonFeedback('Veuillez renseigner votre nom, votre email, votre pays, votre numéro de téléphone / WhatsApp et le montant souhaité.');
      return;
    }

    setDonStatus('submitting');
    setDonFeedback('');
    try {
      await submitDonation({
        name: donName,
        email: donEmail,
        whatsapp: fullPhone,
        country: donCountry,
        amount: donAmount,
        currency: donCurrency,
        message: donMessage,
      });
      const currencySymbol =
        donCurrency === 'EUR'
          ? '€'
          : donCurrency === 'USD'
          ? '$'
          : donCurrency === 'GBP'
          ? '£'
          : donCurrency;
      setDonStatus('success');
      setDonFeedback(
        `Merci ${donName.trim()} ! Votre intention de don (${donAmount.trim()} ${currencySymbol}) a bien été enregistrée. Notre équipe vous contactera prochainement via WhatsApp ou email.`
      );
      setDonName('');
      setDonEmail('');
      setDonWhatsapp('');
      setDonCountry('Togo');
      setDonAmount('');
      setDonCurrency('FCFA');
      setDonMessage('');
    } catch {
      setDonStatus('error');
      setDonFeedback(
        "Une erreur est survenue lors de l'enregistrement du don. Veuillez réessayer."
      );
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fullPhone = formatFullPhoneNumber(conCountry, conWhatsapp);
    if (!conName.trim() || !conEmail.trim() || !conCountry.trim() || !fullPhone || !conMessage.trim()) {
      setConStatus('error');
      setConFeedback('Veuillez renseigner votre nom, votre email, votre pays, votre numéro de téléphone / WhatsApp et votre message.');
      return;
    }

    setConStatus('submitting');
    setConFeedback('');
    try {
      await submitContact({
        name: conName,
        email: conEmail,
        country: conCountry,
        whatsapp: fullPhone,
        subject: conSubject || 'Demande générale',
        message: conMessage,
      });
      setConStatus('success');
      setConFeedback('Votre message a bien été transmis à notre équipe. Nous vous répondrons rapidement.');
      setConName('');
      setConEmail('');
      setConCountry('Togo');
      setConWhatsapp('');
      setConSubject('');
      setConMessage('');
    } catch {
      setConStatus('error');
      setConFeedback("L'envoi du message a échoué. Veuillez réessayer dans quelques instants.");
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      <Navbar onNavigateAdmin={onNavigateAdmin} />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="w-full">
          <div className="relative w-full min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-end overflow-hidden bg-stone-950">
            <ImageWithFallback
              src="/assets/aistudio/Smiling_Women_Holding_French_Thank-You_Sign_13bc73f8.png"
              alt="Volontaires souriantes tenant une pancarte Merci d'avoir choisi MVI TOGO"
              fallbackTitle="Mission Volontaire Internationale (MVI)"
              className="absolute inset-0 w-full h-full object-cover object-[50%_22%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/55 to-stone-950/25"
            />

            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
              <div className="max-w-2xl">
                <p className="text-sm sm:text-base font-semibold text-orange-300 tracking-wide mb-3">
                  Mission Volontaire Internationale (MVI)
                </p>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance] mb-5">
                  Agir sur le terrain, bâtir des solutions durables.
                </h1>
                <p className="text-base sm:text-lg text-stone-100 leading-relaxed mb-8">
                  MVI s'engage pour un développement à la base, durable et humanitaire, fondé sur l'échange, l'action concrète, la restauration de l'environnement et l'accompagnement des enfants en situation difficile.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href="#volontaire"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm sm:text-base font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-600"
                  >
                    Devenir volontaire
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#don"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm sm:text-base font-semibold text-white bg-emerald-800/90 hover:bg-emerald-800 border border-emerald-500/40 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    Faire un don
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-b border-stone-200">
            <p className="font-display text-base sm:text-lg font-semibold text-emerald-900">
              Depuis 2008 - Association franco-togolaise
            </p>
          </div>
        </section>

        {/* PRÉSENTATION MVI */}
        <section className="bg-[#FAF8F4] border-b border-stone-200 py-14 sm:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white rounded-3xl shadow-sm border border-stone-200/80 p-7 sm:p-11 lg:p-14"
            >
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-emerald-900">
                Bienvenue chez MVI
              </h2>
              <div className="mt-3 mb-8 flex items-center gap-1.5" aria-hidden="true">
                <span className="h-1 w-14 rounded-full bg-emerald-800" />
                <span className="h-1 w-7 rounded-full bg-orange-500" />
              </div>

              <div className="space-y-6 text-base sm:text-[17px] text-stone-950 leading-[1.85]">
                <p>
                  Face aux crises économiques, sociales et spirituelles de notre époque, nos modèles de société semblent s&apos;essouffler. Pourtant, l&apos;enthousiasme et la solidarité du volontariat international représentent un formidable levier de transformation positive. C&apos;est dans cette dynamique que la <strong className="font-bold text-stone-950">Mission Volontaire Internationale (MVI)</strong> s&apos;engage pour un <strong className="font-bold text-stone-950">développement à la base, durable et humanitaire</strong>. Notre action est fondée sur l&apos;échange, l&apos;action concrète, la restauration de l&apos;environnement et l&apos;accompagnement des enfants en situation difficile.
                </p>
                <p>
                  Convaincus d&apos;être un maillon essentiel de cette chaîne de solidarité mondiale, en France comme partout dans le monde, nous soutenons toutes les initiatives qui redonnent vie à la terre et préservent la dignité humaine. Alors que le monde traverse des bouleversements profonds qui révèlent l&apos;urgence de renouveler nos modèles sociaux, l&apos;élan de solidarité des personnes au grand cœur offre une réelle opportunité de changement pour les générations futures.
                </p>
                <p>
                  MVI place la <strong className="font-bold text-stone-950">protection de l&apos;environnement</strong> et l&apos;<strong className="font-bold text-stone-950">épanouissement de l&apos;enfant</strong> au cœur d&apos;une vision humanitaire et durable. Nous sommes convaincus que chaque individu a le pouvoir de transformer sa terre et de changer la vie d&apos;un enfant défavorisé. En nous associant à des initiatives de volontariat international axées sur l&apos;équité, nous développons des projets concrets pour améliorer le quotidien des plus démunis dans un écosystème viable.
                </p>
                <p>
                  Aujourd&apos;hui, l&apos;action de MVI est essentielle : elle apporte une valeur ajoutée à l&apos;<strong className="font-bold text-stone-950">agriculture écologique</strong> et au <strong className="font-bold text-stone-950">reboisement</strong> des terres, tout en offrant aux jeunes générations les outils nécessaires pour surmonter leurs difficultés actuelles et se bâtir un avenir serein.
                </p>
                <p>
                  Si vous partagez cette vision et que vous souhaitez découvrir le monde autrement, MVI vous offre un cadre humain unique pour vous engager concrètement à travers le volontariat.
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* NOS 4 MISSIONS PRINCIPALES */}
        <section className="bg-[#FAF8F4] border-b border-stone-200 py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl mb-10 sm:mb-12"
            >
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-emerald-900">
                Nos 4 missions principales
              </h2>
              <div className="mt-3 mb-4 flex items-center gap-1.5" aria-hidden="true">
                <span className="h-1 w-14 rounded-full bg-emerald-800" />
                <span className="h-1 w-7 rounded-full bg-orange-500" />
              </div>
              <p className="text-base sm:text-lg text-stone-700">
                En bref, ce que fait MVI sur le terrain.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {MAIN_MISSIONS.map((mission, idx) => {
                const IconComponent = mission.Icon;
                return (
                  <motion.article
                    key={mission.title}
                    initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      duration: 0.45,
                      delay: shouldReduceMotion ? 0 : idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="bg-white rounded-2xl shadow-sm border border-stone-200/80 overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full bg-stone-200 overflow-hidden border-b border-stone-200/80">
                      <ImageWithFallback
                        src={mission.image}
                        alt={mission.alt}
                        fallbackTitle="Photo"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-6 flex-1 flex flex-col">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-800 mb-4 shrink-0">
                        <IconComponent className="w-5 h-5" strokeWidth={1.75} />
                      </div>
                      <h3 className="font-display text-lg font-bold text-stone-950 mb-2">
                        {mission.title}
                      </h3>
                      <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                        {mission.text}
                      </p>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* MISSION & VALEURS */}
        <motion.div
          initial={
            shouldReduceMotion
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: isMobile ? 12 : 30, scale: isMobile ? 0.99 : 0.98 }
          }
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{
            duration: shouldReduceMotion ? 0 : isMobile ? 0.55 : 1,
            ease: 'easeOut',
          }}
        >
          <section
            id="mission"
            className="bg-emerald-950 text-white py-16 lg:py-24 md:transition-[transform,box-shadow] md:duration-[400ms] md:ease-out md:hover:-translate-y-[3px] md:hover:shadow-[0_24px_48px_-12px_rgba(2,44,34,0.45)]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-start">
                <div className="lg:col-span-5">
                  <motion.p
                    {...textRevealProps(0.15)}
                    className="text-base sm:text-lg text-white leading-relaxed tracking-wide"
                  >
                    Mission Volontaire Internationale (MVI) est une association franco-togolaise créée en 2008. Gérée par de jeunes bénévoles, elle est laïque, sans but lucratif et ouverte à tous. Son objectif est d&apos;aider les familles défavorisées et de protéger l&apos;environnement.
                  </motion.p>
                </div>

                <div className="lg:col-span-7 divide-y divide-emerald-800/80 border-y border-emerald-800/80">
                  <div className="py-6 first:pt-2">
                    <motion.h2
                      {...textRevealProps(0.3)}
                      className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide mb-4"
                    >
                      Nos 4 missions principales
                    </motion.h2>
                    <ul className="list-disc pl-5 space-y-2.5 text-base text-white/95 leading-relaxed">
                      <motion.li {...textRevealProps(0.42)}>
                        Former les jeunes aux enjeux de l&apos;environnement.
                      </motion.li>
                      <motion.li {...textRevealProps(0.54)}>
                        Aider les enfants et les familles en difficulté.
                      </motion.li>
                      <motion.li {...textRevealProps(0.66)}>
                        Éduquer les communautés aux gestes écologiques.
                      </motion.li>
                      <motion.li {...textRevealProps(0.78)}>
                        Agir sur le terrain grâce aux bénévoles.
                      </motion.li>
                    </ul>
                  </div>

                  <div className="py-6 space-y-4">
                    <motion.h2
                      {...textRevealProps(0.9)}
                      className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide"
                    >
                      Nos domaines d&apos;action
                    </motion.h2>
                    <motion.p
                      {...textRevealProps(1.02)}
                      className="text-base text-white/95 leading-relaxed"
                    >
                      MVI organise des missions de bénévolat, des chantiers solidaires et des stages au Togo dans plusieurs secteurs :
                    </motion.p>
                    <motion.p
                      {...textRevealProps(1.14)}
                      className="text-base text-white/95 leading-relaxed"
                    >
                      Environnement : agriculture écologique, reboisement avec les habitants et écotourisme.
                    </motion.p>
                    <motion.p
                      {...textRevealProps(1.26)}
                      className="text-base text-white/95 leading-relaxed"
                    >
                      Social &amp; Culture : aide à l&apos;enfance, gestion de projets et activités artistiques.
                    </motion.p>
                  </div>

                  <div className="py-6 last:pb-2 space-y-4 text-base text-white/95 leading-relaxed">
                    <motion.p {...textRevealProps(1.38)}>
                      Nos projets s&apos;adressent à tout le monde (étudiants, professionnels, familles, retraités). Aucune compétence particulière n&apos;est requise : chaque personne peut apporter son aide.
                    </motion.p>
                    <motion.p {...textRevealProps(1.5)}>
                      Utilité réelle : Nous travaillons avec des écoles, des hôpitaux et des associations locales pour répondre aux vrais besoins du terrain.
                    </motion.p>
                    <motion.p {...textRevealProps(1.62)}>
                      Suivi complet : Nous vous accompagnons avant votre départ pour préparer la mission, puis notre équipe locale vous encadre sur place pour assurer votre sécurité.
                    </motion.p>
                    <motion.p {...textRevealProps(1.74)}>
                      La MVI intervient régulièrement auprès de la population, dans un esprit de participation active et de résolution des problèmes. L&apos;action de MVI en Environnement repose en grande partie sur la production de pépinières pouvant servir aux reboisements, elle compte notamment sur l&apos;engagement des membres et des volontaires de tout bord.
                    </motion.p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </motion.div>

        {/* DOMAINES D'ACTION & GALERIE DE TERRAIN */}
        <section id="domaines" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-emerald-800 mb-2">
              Domaines d’intervention
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 [text-wrap:balance] mb-4">
              Quatre secteurs prioritaires sur le terrain
            </h2>
            <p className="text-base text-stone-600 leading-relaxed">
              Découvrez nos missions en images et sélectionnez le pôle correspondant à vos compétences pour rejoindre la prochaine équipe.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {DOMAINS.map((item) => (
              <article
                key={item.id}
                className="group bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100 border-b border-stone-200">
                  <ImageWithFallback
                    src={item.image}
                    alt={item.alt}
                    fallbackTitle={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="p-6 sm:p-8 flex-1 flex flex-col">
                  <p className="text-xs font-medium text-stone-500 mb-2">
                    <span>{item.index}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>{item.subtitle}</span>
                  </p>
                  <h3 className="font-display text-xl font-bold text-stone-950 mb-3">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-base text-stone-600 leading-relaxed mb-6 flex-1">
                    {item.description}
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => handleSelectDomainAndScroll(item.id)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-emerald-900 bg-emerald-50 hover:bg-orange-600 hover:text-white border border-emerald-200 hover:border-orange-600 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                    >
                      Postuler en {item.id}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* DEVENIR VOLONTAIRE */}
        <section id="volontaire" className="bg-white border-y border-stone-200 py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-orange-600 mb-2">
                  Engagement sur le terrain
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 [text-wrap:balance] mb-4">
                  Devenir volontaire
                </h2>
                <p className="text-base text-stone-600 leading-relaxed mb-8">
                  Que vous soyez professionnel de santé, enseignant, ingénieur, artisan ou étudiant motivé, déposez votre candidature. Notre coordination étudie chaque profil selon les besoins actifs des missions.
                </p>

                <div className="space-y-6 border-t border-stone-200 pt-6">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-900 mb-1">
                      01. Dépôt de candidature en ligne
                    </h3>
                    <p className="text-sm text-stone-600">
                      Indiquez votre pays, votre ville, votre numéro WhatsApp et le domaine qui vous correspond.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-900 mb-1">
                      02. Échange d’orientation sous 48 h
                    </h3>
                    <p className="text-sm text-stone-600">
                      Un coordinateur valide vos disponibilités et vous présente les missions ouvertes sur votre créneau.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-900 mb-1">
                      03. Préparation et accueil sur place
                    </h3>
                    <p className="text-sm text-stone-600">
                      Briefing logistique, accueil à l’arrivée et encadrement permanent par notre référent local.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleVolunteerSubmit}
                  className="bg-stone-50 border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5"
                >
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="vol-fullname" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Nom complet *
                      </label>
                      <input
                        id="vol-fullname"
                        type="text"
                        required
                        value={volFullName}
                        onChange={(e) => setVolFullName(e.target.value)}
                        placeholder="Ex. Aminata Diallo"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="vol-email" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Email *
                      </label>
                      <input
                        id="vol-email"
                        type="email"
                        required
                        value={volEmail}
                        onChange={(e) => setVolEmail(e.target.value)}
                        placeholder="votre.email@domaine.com"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="vol-country" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Pays *
                      </label>
                      <CountrySelect
                        id="vol-country"
                        value={volCountry}
                        onChange={setVolCountry}
                        variant="white"
                      />
                    </div>

                    <div>
                      <label htmlFor="vol-whatsapp" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Numéro de téléphone / WhatsApp *
                      </label>
                      <PhoneInputWithDialCode
                        id="vol-whatsapp"
                        country={volCountry}
                        value={volWhatsapp}
                        onChange={setVolWhatsapp}
                        placeholder="90 00 00 00"
                        variant="white"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="vol-city" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Ville *
                      </label>
                      <input
                        id="vol-city"
                        type="text"
                        required
                        value={volCity}
                        onChange={(e) => setVolCity(e.target.value)}
                        placeholder="Votre ville"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="vol-domain" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Domaine d’action *
                      </label>
                      <select
                        id="vol-domain"
                        value={volDomain}
                        onChange={(e) => setVolDomain(e.target.value as VolunteerDomain)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-stone-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      >
                        <option value="Santé">Santé</option>
                        <option value="Éducation">Éducation</option>
                        <option value="Environnement">Environnement</option>
                        <option value="Construction">Construction</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="vol-message" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Message &amp; disponibilités
                    </label>
                    <textarea
                      id="vol-message"
                      rows={4}
                      value={volMessage}
                      onChange={(e) => setVolMessage(e.target.value)}
                      placeholder="Précisez votre parcours, vos langues parlées et la période souhaitée..."
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>

                  {volStatus === 'success' && (
                    <div
                      role="status"
                      className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm"
                    >
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <p>{volFeedback}</p>
                    </div>
                  )}

                  {volStatus === 'error' && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm"
                    >
                      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <p>{volFeedback}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={volStatus === 'submitting'}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[44px] text-sm sm:text-base font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-600"
                  >
                    {volStatus === 'submitting' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Enregistrement en cours...
                      </>
                    ) : (
                      <>
                        Envoyer ma candidature
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* FAIRE UN DON */}
        <section id="don" className="bg-stone-100 border-b border-stone-200 py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              <div className="lg:col-span-6">
                <p className="text-sm font-medium text-emerald-800 mb-2">
                  Soutien direct aux projets
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 [text-wrap:balance] mb-4">
                  Faire un don solidaire
                </h2>
                <p className="text-base text-stone-600 leading-relaxed mb-8">
                  Chaque contribution finance l’achat de matériel médical, de fournitures scolaires, de plants forestiers et d’équipements hydrauliques auprès des fournisseurs locaux. Indiquez librement le montant de votre choix : aucun paiement en ligne n’est effectué sur ce site.
                </p>

                <div className="space-y-5 border-t border-stone-200 pt-6">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-900 mb-1">
                      01. Participation entièrement libre
                    </h3>
                    <p className="text-sm text-stone-600">
                      Vous choisissez librement le montant et la devise qui vous conviennent, selon vos possibilités.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-900 mb-1">
                      02. Coordination directe par WhatsApp
                    </h3>
                    <p className="text-sm text-stone-600">
                      Après enregistrement, un responsable vous contacte sur WhatsApp pour organiser la remise en toute sécurité.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-stone-900 mb-1">
                      03. Suivi transparent sur le terrain
                    </h3>
                    <p className="text-sm text-stone-600">
                      Votre soutien est inscrit dans notre registre et affecté directement aux communautés partenaires.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <form
                  onSubmit={handleDonationSubmit}
                  className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5"
                >
                  <div className="flex items-center gap-3 pb-4 border-b border-stone-200">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0">
                      <HeartHandshake className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-stone-950">
                        Enregistrer un don
                      </h3>
                      <p className="text-xs text-stone-500">
                        Contribution libre, sans paiement en ligne
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="don-amount" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Montant libre *
                      </label>
                      <input
                        id="don-amount"
                        type="text"
                        required
                        value={donAmount}
                        onChange={(e) => setDonAmount(e.target.value)}
                        placeholder="Ex. 500 000 ou 50"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="don-currency" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Monnaie *
                      </label>
                      <select
                        id="don-currency"
                        required
                        value={donCurrency}
                        onChange={(e) => setDonCurrency(e.target.value as DonationCurrency)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      >
                        <option value="FCFA">Franc CFA (FCFA)</option>
                        <option value="EUR">Euro (€)</option>
                        <option value="USD">Dollar USD ($)</option>
                        <option value="GBP">Livre Sterling (£)</option>
                        <option value="CAD">Dollar Canadien (CAD)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="don-name" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Nom *
                      </label>
                      <input
                        id="don-name"
                        type="text"
                        required
                        value={donName}
                        onChange={(e) => setDonName(e.target.value)}
                        placeholder="Votre nom complet"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="don-email" className="block text-sm font-medium text-stone-800 mb-1.5">
                        Email *
                      </label>
                      <input
                        id="don-email"
                        type="email"
                        required
                        value={donEmail}
                        onChange={(e) => setDonEmail(e.target.value)}
                        placeholder="votre@email.com"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="don-country" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Pays *
                    </label>
                    <CountrySelect
                      id="don-country"
                      value={donCountry}
                      onChange={setDonCountry}
                      variant="stone"
                    />
                  </div>

                  <div>
                    <label htmlFor="don-whatsapp" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Numéro de téléphone / WhatsApp *
                    </label>
                    <PhoneInputWithDialCode
                      id="don-whatsapp"
                      country={donCountry}
                      value={donWhatsapp}
                      onChange={setDonWhatsapp}
                      placeholder="90 00 00 00"
                      variant="stone"
                    />
                  </div>

                  <div>
                    <label htmlFor="don-message" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Message (optionnel)
                    </label>
                    <textarea
                      id="don-message"
                      rows={3}
                      value={donMessage}
                      onChange={(e) => setDonMessage(e.target.value)}
                      placeholder="Un mot de soutien pour les équipes ou le projet ciblé..."
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>

                  {donStatus === 'success' && (
                    <div
                      role="status"
                      className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm"
                    >
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <p>{donFeedback}</p>
                    </div>
                  )}

                  {donStatus === 'error' && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm"
                    >
                      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <p>{donFeedback}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={donStatus === 'submitting'}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[44px] text-sm sm:text-base font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-800"
                  >
                    {donStatus === 'submitting' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Enregistrement du don...
                      </>
                    ) : (
                      <>
                        Enregistrer mon don
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* CONTACT */}
        <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-emerald-800 mb-2">
                Coordination &amp; partenariats
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 [text-wrap:balance] mb-4">
                Contactez notre équipe
              </h2>
              <p className="text-base text-stone-600 leading-relaxed mb-8">
                Une question sur nos prochaines missions, un partenariat associatif ou un projet local ? Écrivez-nous directement via ce formulaire ou contactez nos coordinations au Togo et en France.
              </p>

              <div className="space-y-4 text-sm text-stone-700 border-t border-stone-200 pt-6">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-stone-900">Coordination Togo</p>
                    <p className="text-stone-700">
                      Togo : <span className="font-mono tabular-nums">+228 9010 8118</span> -{' '}
                      <a
                        href="mailto:Mvitogo1@gmail.com"
                        className="text-emerald-800 font-medium hover:underline underline-offset-2"
                      >
                        Mvitogo1@gmail.com
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-stone-900">Coordination France</p>
                    <p className="text-stone-700">
                      France : <span className="font-mono tabular-nums">+33 627893849</span> -{' '}
                      <a
                        href="mailto:Assomvi10@gmail.com"
                        className="text-emerald-800 font-medium hover:underline underline-offset-2"
                      >
                        Assomvi10@gmail.com
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-stone-900">Messagerie directe</p>
                    <div className="flex flex-col gap-1 mt-0.5">
                      <a
                        href="mailto:Mvitogo1@gmail.com"
                        className="text-emerald-800 hover:underline underline-offset-2"
                      >
                        Mvitogo1@gmail.com
                      </a>
                      <a
                        href="mailto:Assomvi10@gmail.com"
                        className="text-emerald-800 hover:underline underline-offset-2"
                      >
                        Assomvi10@gmail.com
                      </a>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href="https://wa.me/22890108118"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-700"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Togo
                  </a>
                  <a
                    href="https://wa.me/33627893849"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-700"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp France
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleContactSubmit}
                className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5"
              >
                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="con-name" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Nom complet *
                    </label>
                    <input
                      id="con-name"
                      type="text"
                      required
                      value={conName}
                      onChange={(e) => setConName(e.target.value)}
                      placeholder="Votre nom"
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="con-email" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Email *
                    </label>
                    <input
                      id="con-email"
                      type="email"
                      required
                      value={conEmail}
                      onChange={(e) => setConEmail(e.target.value)}
                      placeholder="votre.email@domaine.com"
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="con-country" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Pays *
                    </label>
                    <CountrySelect
                      id="con-country"
                      value={conCountry}
                      onChange={setConCountry}
                      variant="stone"
                    />
                  </div>

                  <div>
                    <label htmlFor="con-whatsapp" className="block text-sm font-medium text-stone-800 mb-1.5">
                      Numéro de téléphone / WhatsApp *
                    </label>
                    <PhoneInputWithDialCode
                      id="con-whatsapp"
                      country={conCountry}
                      value={conWhatsapp}
                      onChange={setConWhatsapp}
                      placeholder="90 00 00 00"
                      variant="stone"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="con-subject" className="block text-sm font-medium text-stone-800 mb-1.5">
                    Objet du message
                  </label>
                  <input
                    id="con-subject"
                    type="text"
                    value={conSubject}
                    onChange={(e) => setConSubject(e.target.value)}
                    placeholder="Partenariat, renseignements mission, presse..."
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                <div>
                  <label htmlFor="con-message" className="block text-sm font-medium text-stone-800 mb-1.5">
                    Message *
                  </label>
                  <textarea
                    id="con-message"
                    rows={4}
                    required
                    value={conMessage}
                    onChange={(e) => setConMessage(e.target.value)}
                    placeholder="Comment pouvons-nous vous aider ?"
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                {conStatus === 'success' && (
                  <div
                    role="status"
                    className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm"
                  >
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <p>{conFeedback}</p>
                  </div>
                )}

                {conStatus === 'error' && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm"
                  >
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <p>{conFeedback}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={conStatus === 'submitting'}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm sm:text-base font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-600"
                >
                  {conStatus === 'submitting' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      Envoyer le message
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Direct contacts displayed below the form */}
              <div className="bg-stone-100 border border-stone-200 rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-sm font-bold text-stone-950">
                  Contacts directs officiels
                </h3>
                <div className="space-y-2 text-sm text-stone-800">
                  <p>
                    Togo : <span className="font-mono tabular-nums">+228 9010 8118</span> -{' '}
                    <a
                      href="mailto:Mvitogo1@gmail.com"
                      className="text-emerald-800 font-semibold hover:underline underline-offset-2"
                    >
                      Mvitogo1@gmail.com
                    </a>
                  </p>
                  <p>
                    France : <span className="font-mono tabular-nums">+33 627893849</span> -{' '}
                    <a
                      href="mailto:Assomvi10@gmail.com"
                      className="text-emerald-800 font-semibold hover:underline underline-offset-2"
                    >
                      Assomvi10@gmail.com
                    </a>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="https://wa.me/22890108118"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Togo
                  </a>
                  <a
                    href="https://wa.me/33627893849"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp France
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="bg-emerald-950 text-stone-300 border-t border-emerald-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="font-display text-base font-bold text-white">
                Mission Volontaire Internationale (MVI)
              </p>
              <div className="text-sm text-emerald-100/90 space-y-1">
                <p>
                  Togo : <span className="font-mono tabular-nums">+228 9010 8118</span> -{' '}
                  <a
                    href="mailto:Mvitogo1@gmail.com"
                    className="text-white underline underline-offset-2 hover:text-orange-300"
                  >
                    Mvitogo1@gmail.com
                  </a>
                </p>
                <p>
                  France : <span className="font-mono tabular-nums">+33 627893849</span> -{' '}
                  <a
                    href="mailto:Assomvi10@gmail.com"
                    className="text-white underline underline-offset-2 hover:text-orange-300"
                  >
                    Assomvi10@gmail.com
                  </a>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://wa.me/22890108118"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Togo
              </a>
              <a
                href="https://wa.me/33627893849"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp France
              </a>
            </div>
          </div>

          <div className="pt-6 border-t border-emerald-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-xs text-emerald-200/75">
              © {new Date().getFullYear()} Mission Volontaire Internationale (MVI). Tous droits réservés.
            </p>

            <div className="flex flex-wrap items-center gap-6 text-sm">
              <a href="#mission" className="hover:text-white transition-colors">
                Mission
              </a>
              <a href="#domaines" className="hover:text-white transition-colors">
                Domaines
              </a>
              <a href="#volontaire" className="hover:text-white transition-colors">
                Devenir volontaire
              </a>
              <a href="#don" className="hover:text-white transition-colors">
                Faire un don
              </a>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateAdmin();
                }}
                className="inline-flex items-center gap-1.5 text-orange-300 hover:text-orange-200 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                Espace Admin
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
