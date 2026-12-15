import { Link } from 'react-router'

const courseLinks = [
  { label: 'Calculus', to: '/practice' },
  { label: 'Math 1 EOC', to: '/practice' },
  { label: 'Math 3 EOC', to: '/practice' },
  { label: 'Math 6 EOG', to: '/practice' },
  { label: 'Math 7 EOG', to: '/practice' },
  { label: 'Math 8 EOG', to: '/practice' },
]

const resourceLinks = [
  { label: 'Generator', to: '/generator' },
  { label: 'Practice Mode', to: '/practice' },
  { label: 'Worksheets', to: '/worksheets' },
  { label: 'Learn', to: '/learn' },
  { label: 'About', to: '/about' },
]

const connectLinks = [
  { label: 'Math Coaching', href: 'https://mathpivot.com/coaches' },
  { label: 'Math Clinics', href: 'https://mathpivot.com/#programs' },
  { label: 'GitHub', href: 'https://github.com/emkwambe/practice-mathpivot' },
  { label: 'Report Issue', href: 'https://github.com/emkwambe/practice-mathpivot/issues' },
  { label: 'Suggest Feature', href: 'https://github.com/emkwambe/practice-mathpivot/issues' },
]

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="print:hidden w-full border-t border-[#1F1F1F] bg-[#050505]">
      <div className="container-mathgen pt-20 pb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8">
          {/* Brand Column */}
          <div className="flex flex-col gap-4">
            <Link to="/" className="flex items-center gap-1.5">
              <span className="font-display text-[1.25rem] text-[#C9A86C]">∫</span>
              <span className="font-display text-[1.25rem] text-white">MathPivot</span>
            </Link>
            <p className="text-[0.875rem] text-[#8A8A8A] leading-relaxed">
              Free practice problems for calculus students and NC Math EOC/EOG prep.
            </p>
            <p className="text-[0.75rem] text-[#555555]">
              {year} MathPivot. Open source.
            </p>
          </div>

          {/* Courses Column */}
          <div className="flex flex-col gap-4">
            <h4 className="text-[0.875rem] font-semibold text-white uppercase tracking-wider">
              Courses
            </h4>
            <ul className="flex flex-col gap-2.5">
              {courseLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-[0.875rem] text-[#8A8A8A] hover:text-white transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Resources Column */}
          <div className="flex flex-col gap-4">
            <h4 className="text-[0.875rem] font-semibold text-white uppercase tracking-wider">
              Resources
            </h4>
            <ul className="flex flex-col gap-2.5">
              {resourceLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-[0.875rem] text-[#8A8A8A] hover:text-white transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Connect Column */}
          <div className="flex flex-col gap-4">
            <h4 className="text-[0.875rem] font-semibold text-white uppercase tracking-wider">
              Connect
            </h4>
            <ul className="flex flex-col gap-2.5">
              {connectLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[0.875rem] text-[#8A8A8A] hover:text-white transition-colors duration-200"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-16 pt-6 border-t border-[#1F1F1F] text-center">
          <p className="text-[0.75rem] text-[#555555]">
            {year} MathPivot. Built for math students everywhere.
          </p>
        </div>
      </div>
    </footer>
  )
}
