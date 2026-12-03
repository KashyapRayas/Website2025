import { useRef, useState } from 'react';
import gsap from 'gsap'
import { useButtonSounds } from '../hooks/useButtonSounds';
import { useGSAP } from '@gsap/react';
import styles from './HeaderMobile.module.css'
import LinkButton from '../components/LinkButton/LinkButton';

const HeaderMobile = ({lenis}) => {
    const { playHover: _playHover, playClick: _playClick } = useButtonSounds();
    const playHover = () => _playHover(3);
    const playClick = () => _playClick(3);

    const [isMenuActive, setIsMenuActive] = useState(false);
    const menuRef = useRef(null);
    const greenRectRef = useRef(null)
    const prevMenuStateRef = useRef(false);

    useGSAP(()=>{
        if (!menuRef.current) return;

        const tl = gsap.timeline();

        if (prevMenuStateRef.current === isMenuActive) {
            return;
        }

        prevMenuStateRef.current = isMenuActive;

        if (isMenuActive) {
            tl.fromTo(greenRectRef.current , {
                clipPath: "inset(50% 50% 50% 50% round 9px)",
                height: "100dvh",
                width: "100%",
            }, {
                clipPath: "inset(0% 0% 0% 0% round 9px)",
                duration: 0.9,
                ease: "power2.out",
            })
            .fromTo(menuRef.current, {
                clipPath: "inset(50% 50% 50% 50% round 9px)",
                height: "100dvh",
                width: "100%",
            }, {
                clipPath: "inset(0% 0% 0% 0% round 9px)",
                duration: 1.2,
                ease: "power2.out",
            }, "<0.3");
        } else {
            tl.to(menuRef.current, {
                clipPath: "inset(50% 50% 50% 50% round 9px)",
                duration: 0.9,
                ease: "power2.in",
                delay: 0.6
            })
            .to(greenRectRef.current, {
                clipPath: "inset(50% 50% 50% 50% round 9px)",
                duration: 1.2,
                ease: "power2.in",
            }, "<0.3");
        }
    }, [isMenuActive]);

    const handleMenuToggle = () => {
        setIsMenuActive(!isMenuActive);
    };

    return (
        <div className={styles["header"]}>
            <div className={styles["menu-active"]} aria-hidden={!isMenuActive}>
                <div className={styles["wrapper"]} ref={menuRef} role="dialog" aria-label="Navigation menu" aria-modal="true">
                    <div className={"extremes-wrapper-left"}>
                        <div className={"extremes"}></div>
                    </div>
                    <nav className={styles["middle"]} aria-label="Mobile navigation">
                        <div className={styles["links"]} aria-label="Social links">
                            <a href="https://github.com/kashyaprayas" target='_blank' aria-label="GitHub profile" rel="noopener noreferrer" onMouseEnter={playHover} onClick={playClick}>
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" fill="currentColor"/>
                                </svg>
                            </a>
                            <a href="https://www.linkedin.com/in/kashyaprayas" target='_blank' aria-label="LinkedIn profile" rel="noopener noreferrer" onMouseEnter={playHover} onClick={playClick}>
                                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                <path d="M12.0377 0H0.959766C0.429102 0 0 0.418945 0 0.936914V12.0605C0 12.5785 0.429102 13 0.959766 13H12.0377C12.5684 13 13 12.5785 13 12.0631V0.936914C13 0.418945 12.5684 0 12.0377 0ZM3.85684 11.0779H1.92715V4.87246H3.85684V11.0779ZM2.89199 4.02695C2.27246 4.02695 1.77227 3.52676 1.77227 2.90977C1.77227 2.29277 2.27246 1.79258 2.89199 1.79258C3.50898 1.79258 4.00918 2.29277 4.00918 2.90977C4.00918 3.52422 3.50898 4.02695 2.89199 4.02695ZM11.0779 11.0779H9.15078V8.06152C9.15078 7.34297 9.13809 6.41621 8.14785 6.41621C7.14492 6.41621 6.99258 7.20078 6.99258 8.01074V11.0779H5.06797V4.87246H6.91641V5.72051H6.9418C7.19824 5.23301 7.82793 4.71758 8.76484 4.71758C10.7174 4.71758 11.0779 6.00234 11.0779 7.67305V11.0779Z" fill="currentColor"/>
                                </svg>
                            </a>
                            <a href="mailto:kashyap.rayas@gmail.com" aria-label="Send email" onMouseEnter={playHover} onClick={playClick}>
                                <svg width="15" height="13" viewBox="0 0 15 13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                <path d="M14.25 0.875H0.75C0.600816 0.875 0.457742 0.934263 0.352252 1.03975C0.246763 1.14524 0.1875 1.28832 0.1875 1.4375V11C0.1875 11.2984 0.306026 11.5845 0.517005 11.7955C0.727983 12.0065 1.01413 12.125 1.3125 12.125H13.6875C13.9859 12.125 14.272 12.0065 14.483 11.7955C14.694 11.5845 14.8125 11.2984 14.8125 11V1.4375C14.8125 1.28832 14.7532 1.14524 14.6477 1.03975C14.5423 0.934263 14.3992 0.875 14.25 0.875ZM13.6875 11H1.3125V2.71648L7.11961 8.03984C7.22338 8.13511 7.35913 8.18797 7.5 8.18797C7.64087 8.18797 7.77662 8.13511 7.88039 8.03984L13.6875 2.71648V11Z" fill="currentColor"/>
                                </svg>
                            </a>
                            <a href="https://drive.google.com/file/d/1GGX_u6EIBeBkoFNA3Sj9gTdqTTeH7RiQ/view?usp=sharing" target='_blank' aria-label="View resume (PDF)" rel="noopener noreferrer" onMouseEnter={playHover} onClick={playClick}>
                                <svg width="11" height="13" viewBox="0 0 11 13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                <path d="M10.8538 3.64625L7.35375 0.14625C7.30728 0.099833 7.25212 0.063026 7.19143 0.037932C7.13073 0.0128379 7.06568 -5.14929e-05 7 1.546e-07H1C0.734784 1.546e-07 0.48043 0.105357 0.292893 0.292893C0.105357 0.48043 0 0.734784 0 1V12C0 12.2652 0.105357 12.5196 0.292893 12.7071C0.48043 12.8946 0.734784 13 1 13H10C10.2652 13 10.5196 12.8946 10.7071 12.7071C10.8946 12.5196 11 12.2652 11 12V4C11.0001 3.93432 10.9872 3.86927 10.9621 3.80858C10.937 3.74788 10.9002 3.69272 10.8538 3.64625ZM7.5 9.5H3.5C3.36739 9.5 3.24021 9.44732 3.14645 9.35355C3.05268 9.25979 3 9.13261 3 9C3 8.86739 3.05268 8.74021 3.14645 8.64645C3.24021 8.55268 3.36739 8.5 3.5 8.5H7.5C7.63261 8.5 7.75979 8.55268 7.85355 8.64645C7.94732 8.74021 8 8.86739 8 9C8 9.13261 7.94732 9.25979 7.85355 9.35355C7.75979 9.44732 7.63261 9.5 7.5 9.5ZM7.5 7.5H3.5C3.36739 7.5 3.24021 7.44732 3.14645 7.35355C3.05268 7.25979 3 7.13261 3 7C3 6.86739 3.05268 6.74021 3.14645 6.64645C3.24021 6.55268 3.36739 6.5 3.5 6.5H7.5C7.63261 6.5 7.75979 6.55268 7.85355 6.64645C7.94732 6.74021 8 6.86739 8 7C8 7.13261 7.94732 7.25979 7.85355 7.35355C7.75979 7.44732 7.63261 7.5 7.5 7.5ZM7 4V1.25L9.75 4H7Z" fill="currentColor"/>
                                </svg>
                            </a>
                        </div>
                        <LinkButton isActive={false} linkName={"HOME"} linkTo={"#HOME"} lenis={lenis} onClick={handleMenuToggle} size="large" offset={true}/>
                        <LinkButton isActive={false} linkName={"WORK"} linkTo={"#WORK"} lenis={lenis} onClick={handleMenuToggle} size="large" offset={true}/>
                        <LinkButton isActive={false} linkName={"ABOUT"} linkTo={"#ABOUT"} lenis={lenis} onClick={handleMenuToggle} size="large" offset={true}/>
                        <LinkButton isActive={false} linkName={"CONTACT"} linkTo={"#CONTACT"} lenis={lenis} onClick={handleMenuToggle} size="large" offset={true}/>
                        <LinkButton isActive={false} linkName={"CLOSE MENU"} linkTo={""} lenis={lenis} onClick={handleMenuToggle} size="large"/>
                    </nav>
                    <div className={"extremes-wrapper-right"}>
                        <div className={"extremes"}></div>
                    </div>
                </div>
                <div className={styles["green-rect"]} ref={greenRectRef}>

                </div>
            </div>

            <div className={"extremes-wrapper-left"}>
                <div className={"extremes"}></div>
            </div>

            <div className={styles["middle"]}>
                {/* <LinkButton isActive={!isHomeActive} linkName={"HOME"} linkTo={"#HOME"} lenis={lenis}/> */}
                <LinkButton isActive={false} linkName={"MENU"} linkTo={""} lenis={lenis} onClick={handleMenuToggle} ariaExpanded={isMenuActive}/>
            </div>

            <div className={styles["rounder"]}>
                <div className={styles["left"]}>
                    <svg
                        className={styles["svg-shrink-right"]}
                        xmlns="http://www.w3.org/2000/svg"
                        width="9"
                        height="9"
                        viewBox="0 0 9 9"
                        fill="none"
                    >
                        <path
                        d="M0 0H9C4.02944 0 3.22128e-07 4.02944 0 9V0Z"
                        fill="var(--off-teal)"
                        />
                    </svg>
                    <svg
                    className={styles["svg-shrink-left"]}
                    xmlns="http://www.w3.org/2000/svg"
                    width="9"
                    height="9"
                    viewBox="0 0 9 9"
                    fill="none"
                    >
                    <path
                    d="M9 0H0C4.97056 0 9 4.02944 9 9V0Z"
                    fill="var(--off-teal)"
                    />
                    </svg>
                </div>
                <div className={styles["middle"]}>
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="9"
                        height="9"
                        viewBox="0 0 9 9"
                        fill="none"
                    >
                        <path
                        d="M0 0H9C4.02944 0 3.22128e-07 4.02944 0 9V0Z"
                        fill="var(--off-teal)"
                        />
                    </svg>
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="9"
                        height="9"
                        viewBox="0 0 9 9"
                        fill="none"
                    >
                        <path
                        d="M9 0H0C4.97056 0 9 4.02944 9 9V0Z"
                        fill="var(--off-teal)"
                        />
                    </svg>
                </div>
                <div className={styles["right"]}>
                    <svg
                        className={styles["svg-shrink-right"]}
                        xmlns="http://www.w3.org/2000/svg"
                        width="9"
                        height="9"
                        viewBox="0 0 9 9"
                        fill="none"
                    >
                        <path
                        d="M0 0H9C4.02944 0 3.22128e-07 4.02944 0 9V0Z"
                        fill="var(--off-teal)"
                        />
                    </svg>
                    <svg
                    className={styles["svg-shrink-left"]}
                    xmlns="http://www.w3.org/2000/svg"
                    width="9"
                    height="9"
                    viewBox="0 0 9 9"
                    fill="none"
                    >
                    <path
                    d="M9 0H0C4.97056 0 9 4.02944 9 9V0Z"
                    fill="var(--off-teal)"
                    />
                    </svg>
                </div>
            </div>

            <div className={"extremes-wrapper-right"}>
                <div className={"extremes"}></div>
            </div>
        </div>
    );
};

export default HeaderMobile;
