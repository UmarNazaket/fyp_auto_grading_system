import { Component } from '@angular/core';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent {
  supportEmail = 'support@intelligrade.ai';
  
  // Features data
  features = [
    {
      icon: 'fas fa-brain',
      title: 'AI-Powered Analysis',
      description: 'Advanced machine learning algorithms analyze student work with human-like understanding.',
      benefits: [
        'Natural language processing',
        'Code syntax analysis',
        'Plagiarism detection',
        'Context-aware grading'
      ]
    },
    {
      icon: 'fas fa-bolt',
      title: 'Instant Feedback',
      description: 'Provide immediate, detailed feedback to students within seconds of submission.',
      benefits: [
        'Real-time grading',
        'Custom rubrics support',
        'Progressive feedback',
        'Personalized comments'
      ]
    },
    {
      icon: 'fas fa-chart-bar',
      title: 'Analytics Dashboard',
      description: 'Comprehensive insights into student performance and class trends.',
      benefits: [
        'Performance tracking',
        'Class analytics',
        'Progress reports',
        'Learning gap identification'
      ]
    }
  ];

  // Process steps
  processSteps = [
    {
      title: 'Upload Assignments',
      description: 'Upload student submissions in any format - text, code, or documents.',
      tags: ['PDF', 'Code Files', 'Documents']
    },
    {
      title: 'Set Criteria',
      description: 'Define your grading rubric or let AI suggest optimal criteria.',
      tags: ['Custom Rubrics', 'AI Suggestions', 'Weighted Scoring']
    },
    {
      title: 'AI Analysis',
      description: 'Our AI evaluates submissions with consistency and precision.',
      tags: ['Instant Grading', 'Detailed Feedback', 'Bias-Free']
    },
    {
      title: 'Review & Export',
      description: 'Review AI suggestions and export grades directly to your LMS.',
      tags: ['LMS Integration', 'Grade Export', 'Reports']
    }
  ];

  // Testimonials
  testimonials = [
    {
      name: 'Dr. Sarah Johnson',
      position: 'Professor of Computer Science',
      institution: 'Stanford University',
      content: 'IntelliGrade AI has reduced our grading time by 90% while improving feedback quality. It\'s revolutionary.',
      avatar: 'assets/avatar1.jpg',
      rating: 5
    },
    {
      name: 'Prof. Michael Chen',
      position: 'Department Head',
      institution: 'MIT',
      content: 'The accuracy and consistency of the AI grading is remarkable. Our teaching assistants now focus on meaningful student interactions.',
      avatar: 'assets/avatar2.jpg',
      rating: 5
    },
    {
      name: 'Dr. Emily Rodriguez',
      position: 'Dean of Education',
      institution: 'Harvard University',
      content: 'This platform has transformed how we approach assessment. The analytics provide insights we never had before.',
      avatar: 'assets/avatar3.jpg',
      rating: 5
    }
  ];

  // Pricing plans
  pricingPlans = [
    {
      name: 'Basic',
      price: '0',
      description: 'Perfect for individual educators',
      features: [
        '100 assignments/month',
        'Basic AI grading',
        'Email support',
        'Standard feedback',
        'Basic analytics'
      ]
    },
    {
      name: 'Professional',
      price: '29',
      description: 'For departments and small teams',
      features: [
        'Unlimited assignments',
        'Advanced AI grading',
        'Priority support',
        'Custom rubrics',
        'Advanced analytics',
        'LMS integration'
      ]
    },
    {
      name: 'Enterprise',
      price: '99',
      description: 'For institutions and universities',
      features: [
        'Everything in Professional',
        'Dedicated support',
        'Custom AI training',
        'API access',
        'White-label solution',
        'SLA guarantee'
      ]
    }
  ];

  // FAQ items
  faqs = [
    {
      question: 'How accurate is the AI grading?',
      answer: 'Our AI achieves 98% accuracy compared to human graders, with continuous learning improving results over time.',
      open: false
    },
    {
      question: 'What file formats are supported?',
      answer: 'We support PDF, DOCX, TXT, Python, Java, C++, JavaScript, and 20+ programming languages and document formats.',
      open: false
    },
    {
      question: 'Is my data secure?',
      answer: 'Yes, we use enterprise-grade encryption, GDPR compliance, and never share your data with third parties.',
      open: false
    },
    {
      question: 'Can I customize the grading criteria?',
      answer: 'Absolutely! You can create custom rubrics, weight different criteria, and train the AI on your specific requirements.',
      open: false
    }
  ];

  // Footer sections
  footerSections = [
    {
      title: 'Product',
      links: ['Features', 'How It Works', 'Pricing', 'Updates', 'API']
    },
    {
      title: 'Resources',
      links: ['Documentation', 'Blog', 'Case Studies', 'Help Center', 'Community']
    },
    {
      title: 'Company',
      links: ['About', 'Careers', 'Contact', 'Privacy', 'Terms']
    }
  ];

  constructor() {}

  tryDemo() {
    console.log('Demo button clicked');
    // Implement demo functionality
    alert('Starting live demo...');
  }

  learnMore() {
    console.log('Learn more clicked');
    // Implement learn more functionality
    window.scrollTo({ top: document.getElementById('features')?.offsetTop || 0, behavior: 'smooth' });
  }

  toggleFaq(faq: any) {
    faq.open = !faq.open;
  }

  scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }

  openMobileMenu() {
    // Implement mobile menu functionality
    console.log('Mobile menu opened');
  }
}